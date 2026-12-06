// The suite's SQL on DataFusion's Rust crates (a pinned main commit): jobs.json
// { models: { name: { table: parquet } }, queries: [{ id, model, sql }] } -> one JSON line per
// query: { id, rows, ms } or { id, error }. Values as the runner writes them: a date as YYYY-MM-DD, a
// date and time to the second (at midnight, the date alone), a decimal as a number, NaN and an
// infinity by their names.
//
// DATAFUSION_MEMORY (bytes): a fair spill pool of that size (none: unbounded). DATAFUSION_TIMEOUT
// (seconds, 10: 24 times DuckDB's slowest query, 410 ms): a query past it is answered as timed out; one that does
// not stop 2 s later (the optimizers' work is not async: it never yields to tokio's timeout) ends
// the process, exit code 3 (the adapter runs the rest again).
// DATAFUSION_PARTITIONS: each query's partitions (DataFusion's default, the cores, when not given;
// the adapter gives the cores shared among its runners). DATAFUSION_CONFIG: DataFusion's settings,
// key=value,... (datafusion.execution.collect_statistics=false ...), on each session.
// The SQL parser's nesting to PARSER_DEPTH (50 by default, past which a deep expression is
// refused as a syntax error: Expected ), found WHEN).
// DATAFUSION_DEBUG (a folder): for each query DataFusion fails, <id>.txt there: its SQL, its plan
// (EXPLAIN) and the first rows of each of its CTEs (WITH ... SELECT * FROM cte), or their error;
// for one past its time, its SQL and the phase it was in. Each answer has its phases' times (ms):
// SQL to plan, the analyzer, the logical optimizer, physical planning (the physical optimizer),
// execution; and the optimizers' time by rule (ms, the logical one's passes summed; a physical
// rule's name as "physical <name>"): rules. A timeout in an optimizer says the rule it was in.
use std::collections::HashMap;
use std::panic::AssertUnwindSafe;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use chrono::{DateTime, NaiveDate, NaiveDateTime, NaiveTime};
use datafusion::arrow::array::{Array, ArrayRef, AsArray};
use datafusion::arrow::compute::cast;
use datafusion::arrow::datatypes::*;
use datafusion::arrow::util::display::{ArrayFormatter, FormatOptions};
use datafusion::execution::memory_pool::FairSpillPool;
use datafusion::execution::runtime_env::RuntimeEnvBuilder;
use datafusion::execution::session_state::SessionStateBuilder;
use datafusion::config::ConfigOptions;
use datafusion::physical_optimizer::{PhysicalOptimizerContext, PhysicalOptimizerRule};
use datafusion::physical_plan::ExecutionPlan;
use datafusion::prelude::*;
use datafusion::common::TableReference;
use futures::FutureExt;
use serde_json::{json, Value};

const PARSER_DEPTH: usize = 2000;

fn context(memory: usize) -> SessionContext {
    let mut config = SessionConfig::new().set_usize("datafusion.sql_parser.recursion_limit", PARSER_DEPTH);
    let partitions: usize = env("DATAFUSION_PARTITIONS", 0);
    if partitions > 0 {
        config = config.with_target_partitions(partitions);
    }
    for kv in std::env::var("DATAFUSION_CONFIG").unwrap_or_default().split(',').filter(|kv| !kv.trim().is_empty()) {
        let (k, v) = kv.split_once('=').expect("DATAFUSION_CONFIG: key=value,...");
        config.options_mut().set(k.trim(), v.trim()).expect("DATAFUSION_CONFIG");
    }
    let ctx = if memory == 0 {
        SessionContext::new_with_config(config)
    } else {
        let rt = RuntimeEnvBuilder::new()
            .with_memory_pool(Arc::new(FairSpillPool::new(memory)))
            .build_arc()
            .expect("runtime");
        SessionContext::new_with_config_rt(config, rt)
    };
    // The same physical optimizer rules, in the same order, each timed.
    let state = ctx.state();
    let rules = state
        .physical_optimizers()
        .iter()
        .map(|r| Arc::new(Timed(Arc::clone(r))) as Arc<dyn PhysicalOptimizerRule + Send + Sync>)
        .collect();
    SessionContext::new_with_state(SessionStateBuilder::new_from_existing(state).with_physical_optimizer_rules(rules).build())
}

// A physical optimizer rule, its time added to the query's rules (the planner's own work is private:
// no observer to time it by, as the logical optimizer has).
#[derive(Debug)]
struct Timed(Arc<dyn PhysicalOptimizerRule + Send + Sync>);

impl Timed {
    fn time<T>(&self, f: impl FnOnce() -> T) -> T {
        let name = format!("physical {}", self.0.name());
        *RULE.lock().unwrap() = name.clone();
        let t = Instant::now();
        let out = f();
        add_rule(&name, t.elapsed().as_millis() as u64);
        out
    }
}

impl PhysicalOptimizerRule for Timed {
    fn optimize(&self, plan: Arc<dyn ExecutionPlan>, config: &ConfigOptions) -> datafusion::error::Result<Arc<dyn ExecutionPlan>> {
        self.time(|| self.0.optimize(plan, config))
    }
    fn optimize_with_context(&self, plan: Arc<dyn ExecutionPlan>, context: &dyn PhysicalOptimizerContext) -> datafusion::error::Result<Arc<dyn ExecutionPlan>> {
        self.time(|| self.0.optimize_with_context(plan, context))
    }
    fn name(&self) -> &str {
        self.0.name()
    }
    fn schema_check(&self) -> bool {
        self.0.schema_check()
    }
}

fn add_rule(name: &str, ms: u64) {
    let mut r = RULES.lock().unwrap();
    match r.iter_mut().find(|(k, _)| k == name) {
        Some(x) => x.1 += ms,
        None => r.push((name.to_string(), ms)),
    }
}

fn float(v: f64) -> Value {
    if v.is_nan() {
        json!("NaN")
    } else if v.is_infinite() {
        json!(if v > 0.0 { "Infinity" } else { "-Infinity" })
    } else {
        json!(v)
    }
}

fn datetime(t: NaiveDateTime) -> Value {
    if t.time() == NaiveTime::MIN {
        json!(t.date().format("%Y-%m-%d").to_string())
    } else {
        json!(t.format("%Y-%m-%d %H:%M:%S").to_string())
    }
}

// One column's values.
fn column(a: &ArrayRef) -> Vec<Value> {
    let n = a.len();
    let cells: Vec<Value> = match a.data_type() {
        DataType::Null => vec![Value::Null; n],
        DataType::Boolean => {
            let b = a.as_boolean();
            (0..n).map(|i| json!(b.value(i))).collect()
        }
        DataType::Int8 | DataType::Int16 | DataType::Int32 | DataType::Int64 | DataType::UInt8 | DataType::UInt16 | DataType::UInt32 => {
            let c = cast(a, &DataType::Int64).expect("cast");
            let p = c.as_primitive::<Int64Type>();
            (0..n).map(|i| json!(p.value(i))).collect()
        }
        DataType::UInt64 => {
            let p = a.as_primitive::<UInt64Type>();
            (0..n).map(|i| json!(p.value(i))).collect()
        }
        DataType::Float16 | DataType::Float32 | DataType::Float64 => {
            let c = cast(a, &DataType::Float64).expect("cast");
            let p = c.as_primitive::<Float64Type>();
            (0..n).map(|i| float(p.value(i))).collect()
        }
        // A decimal as the nearest float: its text, parsed.
        DataType::Decimal32(..) | DataType::Decimal64(..) | DataType::Decimal128(..) | DataType::Decimal256(..) => {
            let f = ArrayFormatter::try_new(a.as_ref(), &FormatOptions::default()).expect("format");
            (0..n).map(|i| float(f.value(i).to_string().parse::<f64>().unwrap_or(f64::NAN))).collect()
        }
        DataType::Utf8 | DataType::LargeUtf8 | DataType::Utf8View => {
            let c = cast(a, &DataType::Utf8).expect("cast");
            let s = c.as_string::<i32>();
            (0..n).map(|i| json!(s.value(i))).collect()
        }
        DataType::Date32 | DataType::Date64 => {
            let c = cast(a, &DataType::Date32).expect("cast");
            let p = c.as_primitive::<Date32Type>();
            let epoch = NaiveDate::from_ymd_opt(1970, 1, 1).unwrap();
            (0..n)
                .map(|i| json!((epoch + chrono::Duration::days(p.value(i) as i64)).format("%Y-%m-%d").to_string()))
                .collect()
        }
        // The stored instant (UTC for a zoned one).
        DataType::Timestamp(unit, _) => {
            let at = |i: usize| -> Option<NaiveDateTime> {
                let v = match unit {
                    TimeUnit::Second => a.as_primitive::<TimestampSecondType>().value(i),
                    TimeUnit::Millisecond => a.as_primitive::<TimestampMillisecondType>().value(i),
                    TimeUnit::Microsecond => a.as_primitive::<TimestampMicrosecondType>().value(i),
                    TimeUnit::Nanosecond => a.as_primitive::<TimestampNanosecondType>().value(i),
                };
                let per: i64 = match unit {
                    TimeUnit::Second => 1,
                    TimeUnit::Millisecond => 1_000,
                    TimeUnit::Microsecond => 1_000_000,
                    TimeUnit::Nanosecond => 1_000_000_000,
                };
                let nanos = (v.rem_euclid(per) * (1_000_000_000 / per)) as u32;
                DateTime::from_timestamp(v.div_euclid(per), nanos).map(|d| d.naive_utc())
            };
            (0..n).map(|i| at(i).map(datetime).unwrap_or(Value::Null)).collect()
        }
        // Anything else as DataFusion writes it.
        _ => {
            let f = ArrayFormatter::try_new(a.as_ref(), &FormatOptions::default()).expect("format");
            (0..n).map(|i| json!(f.value(i).to_string())).collect()
        }
    };
    cells.into_iter().enumerate().map(|(i, v)| if a.is_null(i) { Value::Null } else { v }).collect()
}

// The phase the query is in, and the time each phase it went through took (ms): a timeout's
// answer says which phase it was in (the optimizers' work is not async: only the watchdog ends it).
static SQL: Mutex<String> = Mutex::new(String::new());
static PHASE: Mutex<&'static str> = Mutex::new("");
static PHASES: Mutex<Vec<(&'static str, u64)>> = Mutex::new(Vec::new());
static RULE: Mutex<String> = Mutex::new(String::new());
static RULES: Mutex<Vec<(String, u64)>> = Mutex::new(Vec::new());

fn phase(name: &'static str, since: &mut Instant) {
    let mut p = PHASE.lock().unwrap();
    if !p.is_empty() {
        PHASES.lock().unwrap().push((*p, since.elapsed().as_millis() as u64));
    }
    *p = name;
    *since = Instant::now();
}

fn phases() -> Value {
    Value::Object(PHASES.lock().unwrap().iter().map(|(k, v)| (k.to_string(), json!(v))).collect())
}

// The logical optimizer's rules that took a millisecond or more.
fn rules() -> Value {
    Value::Object(RULES.lock().unwrap().iter().filter(|(_, v)| *v > 0).map(|(k, v)| (k.clone(), json!(v))).collect())
}

// The phase a timed-out query was in, with the rule for the logical optimizer.
fn at() -> String {
    let p = *PHASE.lock().unwrap();
    if p == "logical optimizer" || p == "physical planning" {
        format!("{p}, rule {}", RULE.lock().unwrap())
    } else {
        p.to_string()
    }
}

async fn run(ctx: &SessionContext, sql: &str) -> datafusion::error::Result<Vec<Vec<Value>>> {
    PHASES.lock().unwrap().clear();
    RULES.lock().unwrap().clear();
    *PHASE.lock().unwrap() = "";
    let mut t = Instant::now();
    phase("sql to plan", &mut t);
    let (state, plan) = ctx.sql(sql).await?.into_parts();
    // state.optimize(&plan), its two parts timed: the analyzer, then the optimizer rule by rule
    // (the observer runs after each rule; the rule after it in the list is the one running).
    phase("analyzer", &mut t);
    let plan = state.analyzer().execute_and_check(plan, state.config_options().as_ref(), |_, _| {})?;
    phase("logical optimizer", &mut t);
    let names: Vec<String> = state.optimizers().iter().map(|r| r.name().to_string()).collect();
    let mut pass = 0;
    *RULE.lock().unwrap() = format!("{} (pass 1)", names.first().cloned().unwrap_or_default());
    let mut last = Instant::now();
    let plan = state.optimizer().optimize(plan, &state, |_, rule| {
        let name = rule.name();
        add_rule(name, last.elapsed().as_millis() as u64);
        let k = names.iter().position(|n| n == name).map_or(0, |i| i + 1);
        if k == names.len() {
            pass += 1;
        }
        *RULE.lock().unwrap() = format!("{} (pass {})", names[k % names.len()], pass + 1);
        last = Instant::now();
    })?;
    phase("physical planning", &mut t);
    *RULE.lock().unwrap() = "(the planner, before the physical rules)".to_string();
    let exec = state.query_planner().create_physical_plan(&plan, &state).await?;
    phase("execution", &mut t);
    let batches = datafusion::physical_plan::collect(exec, state.task_ctx()).await?;
    phase("", &mut t);
    let mut rows = Vec::new();
    for b in batches {
        let cols: Vec<Vec<Value>> = b.columns().iter().map(column).collect();
        for r in 0..b.num_rows() {
            rows.push(cols.iter().map(|c| c[r].clone()).collect());
        }
    }
    Ok(rows)
}

fn text(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(700).collect()
}

// The query's CTEs, one a line as the dialects write them (name AS (...),): each one's first rows.
async fn debug(ctx: &SessionContext, dir: &str, id: &str, sql: &str, error: &str) {
    let mut out = format!("-- {error}

{sql}

-- EXPLAIN
");
    match ctx.sql(&format!("EXPLAIN {sql}")).await {
        Ok(df) => match df.collect().await {
            Ok(b) => out += &datafusion::arrow::util::pretty::pretty_format_batches(&b).map(|t| t.to_string()).unwrap_or_default(),
            Err(e) => out += &e.to_string(),
        },
        Err(e) => out += &e.to_string(),
    }
    let lines: Vec<&str> = sql.lines().collect();
    for k in 0..lines.len() {
        let line = lines[k].trim_start().trim_start_matches("WITH ");
        let Some(name) = line.split(" AS (").next().filter(|n| line.contains(" AS (") && n.chars().all(|c| c.is_alphanumeric() || c == '_')) else { continue };
        let ctes = lines[..=k].join("
");
        let q = format!("{} SELECT * FROM {name} LIMIT 8", ctes.trim_end().trim_end_matches(','));
        out += &format!("

-- {name}
");
        match ctx.sql(&q).await {
            Ok(df) => match df.collect().await {
                Ok(b) => out += &datafusion::arrow::util::pretty::pretty_format_batches(&b).map(|t| t.to_string()).unwrap_or_default(),
                Err(e) => out += &e.to_string(),
            },
            Err(e) => out += &e.to_string(),
        }
    }
    let file = id.chars().map(|c| if c.is_alphanumeric() || c == '-' || c == '_' { c } else { '_' }).collect::<String>();
    let _ = std::fs::write(format!("{dir}/{file}.txt"), out);
}

fn env<T: std::str::FromStr>(name: &str, default: T) -> T {
    std::env::var(name).ok().and_then(|v| v.parse().ok()).unwrap_or(default)
}

#[tokio::main]
async fn main() {
    let path = std::env::args().nth(1).expect("jobs.json");
    let jobs: Value = serde_json::from_str(&std::fs::read_to_string(path).expect("read")).expect("json");
    let memory: usize = env("DATAFUSION_MEMORY", 0);
    let timeout: f64 = env("DATAFUSION_TIMEOUT", 10.0);

    // The query running (its id) and since when (ms since start): the watchdog ends a process
    // whose query did not stop at its timeout.
    let start = Instant::now();
    let current: Arc<Mutex<Option<String>>> = Arc::new(Mutex::new(None));
    let since = Arc::new(AtomicU64::new(0));
    {
        let (current, since) = (current.clone(), since.clone());
        std::thread::spawn(move || loop {
            std::thread::sleep(Duration::from_secs(1));
            if let Some(id) = current.lock().unwrap().clone() {
                let ms = start.elapsed().as_millis() as u64 - since.load(Ordering::SeqCst);
                if ms as f64 > (timeout + 2.0) * 1000.0 {
                    let at = at();
                    if let Ok(dir) = std::env::var("DATAFUSION_DEBUG") {
                        let file = id.chars().map(|c| if c.is_alphanumeric() || c == '-' || c == '_' { c } else { '_' }).collect::<String>();
                        let _ = std::fs::write(format!("{dir}/{file}.txt"), format!("-- timeout in {at}, phases before it (ms): {}

{}", phases(), SQL.lock().unwrap()));
                    }
                    println!("{}", json!({ "id": id, "error": format!("timeout: no answer from DataFusion in {timeout} s (in {at})"), "phases": phases(), "rules": rules() }));
                    std::process::exit(3);
                }
            }
        });
    }

    let mut contexts: HashMap<String, SessionContext> = HashMap::new();
    for q in jobs["queries"].as_array().expect("queries") {
        let id = q["id"].as_str().unwrap_or_default().to_string();
        let m = q["model"].as_str().unwrap_or_default().to_string();
        *current.lock().unwrap() = Some(id.clone());
        since.store(start.elapsed().as_millis() as u64, Ordering::SeqCst);
        if !contexts.contains_key(&m) {
            let ctx = context(memory);
            let mut err = None;
            for (name, p) in jobs["models"][&m].as_object().expect("model") {
                if let Err(e) = ctx.register_parquet(TableReference::bare(name.as_str()), p.as_str().unwrap_or_default(), ParquetReadOptions::default()).await {
                    err = Some(e.to_string());
                }
            }
            if let Some(e) = err {
                println!("{}", json!({ "id": id, "error": text(&e) }));
                *current.lock().unwrap() = None;
                continue;
            }
            contexts.insert(m.clone(), ctx);
        }
        let ctx = &contexts[&m];
        let sql = q["sql"].as_str().unwrap_or_default();
        *SQL.lock().unwrap() = sql.to_string();
        let t0 = Instant::now();
        // A panic of DataFusion's is that query's answer too.
        let answer = tokio::time::timeout(Duration::from_secs_f64(timeout), AssertUnwindSafe(run(ctx, sql)).catch_unwind()).await;
        let ms = t0.elapsed().as_millis() as u64;
        let line = match answer {
            Err(_) => {
                let at = at();
                if let Ok(dir) = std::env::var("DATAFUSION_DEBUG") {
                    let file = id.chars().map(|c| if c.is_alphanumeric() || c == '-' || c == '_' { c } else { '_' }).collect::<String>();
                    let _ = std::fs::write(format!("{dir}/{file}.txt"), format!("-- timeout in {at}, phases before it (ms): {}

{sql}", phases()));
                }
                json!({ "id": id, "error": format!("timeout: no answer from DataFusion in {timeout} s (in {at})"), "phases": phases(), "rules": rules() })
            }
            Ok(Err(panic)) => {
                let msg = panic.downcast_ref::<String>().cloned().or_else(|| panic.downcast_ref::<&str>().map(|s| s.to_string())).unwrap_or_default();
                json!({ "id": id, "error": text(&format!("panic: {msg}")) })
            }
            Ok(Ok(Err(e))) => {
                if let Ok(dir) = std::env::var("DATAFUSION_DEBUG") {
                    debug(ctx, &dir, &id, sql, &e.to_string()).await;
                }
                json!({ "id": id, "error": text(&e.to_string()) })
            }
            Ok(Ok(Ok(rows))) => json!({ "id": id, "rows": rows, "ms": ms, "phases": phases(), "rules": rules() }),
        };
        println!("{line}");
        *current.lock().unwrap() = None;
    }
}
