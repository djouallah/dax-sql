# dax-sql spec

## What it is

dax-sql compiles a DAX or SQL query over a semantic model to one SQL `SELECT`. The model is
read from a `.bim`, TMDL, or an [Apache Ossie](https://github.com/apache/ossie) model.

## What it follows

- **Ossie: `apache/ossie` main, nothing else.** Read the `core-spec` on `main` and follow it.
  Open PRs, forks and branches are not the spec, so wait until a change merges. `OSSIE.commit` in
  [formats/ossie.js](formats/ossie.js) records the commit dax-sql was last checked against.
  [ossie.yml](.github/workflows/ossie.yml) lists the `core-spec` commits made since then. Read
  them, follow them, then move `OSSIE.commit` forward.
- **Substrait: `substrait-io/substrait` main.** Emit and read back valid Substrait plans against
  `substrait-io/substrait` `main`, keeping `VERSION` in [src/substrait.js](src/substrait.js)
  current and adopting new spec features (such as `RelCommon` on `ReferenceRel` in v0.110) as
  they land so the plan stays clean and free of unnecessary wrappers.
- **Power BI decides the answer.** A query that returns anything other than Power BI's answer is
  a bug, with no waivers. If a semantic is unclear, write probe queries and run them through
  the Oracle rather than guessing. One exception: a SQL query of an Ossie model with no DAX in it
  has no Power BI answer for how text compares, so it follows the engine (DESIGN.md, Text).

## The mission

Improve conformance with Ossie main: each Ossie feature read, each query answered as Power BI
answers it. Work on the engines in this order:

1. **DuckDB** comes first. A feature lands here before any other engine gets it.
2. **T-SQL** (Fabric DWH).
3. **Polars**.
4. **Spark SQL** (LakeSail Sail), then any other engine.

Each engine is its own dialect. A fix for one engine goes in that engine's dialect, and an engine
further down the list never holds back an engine above it.

## The plan is neutral

The Substrait plan is the same for every engine. It uses only plain operators and scalars:
scan, filter, project, aggregate, join, window, sort, CASE, named functions and the like. It
holds no SQL text, no engine-specific function or construct, and no node made up for one
engine. Every dialect's SQL is read back from that same Substrait. Engine tweaks happen in
the dialect, when it prints the plan as SQL. A pass over the plan is only for what helps every
engine. A plan that does not survive the Substrait round trip, or that only one engine can run,
is a bug.

## How progress is measured

- The suite in `conformance/` measures progress: its queries, the goldens from Power BI, and
  the badges on the README. Nothing else counts toward conformance, and nobody keeps a list of
  known mismatches.
- **DuckDB is always at 100%.** That is an invariant, not a target: every query in the suite
  matches Power BI on DuckDB. A new query joins the suite only once DuckDB answers it as Power BI
  does: fix DuckDB first, then add it. A new case DuckDB misses is fixed before anything else.
- **Only deterministic answers are tests.** A query whose Power BI answer is not deterministic
  (it changes from run to run, or depends on unordered storage) or is floating-point noise is
  not a test: it does not go in the suite. Rewrite it so the answer is deterministic, or leave
  it out.
- Never edit a query or a golden to make dax-sql pass. Fix the compiler instead.
- CI is the check. Every change to main is a pull request that `PR verdict` found safe: main's own
  suite and tests on its code, and Power BI's answer where it changes one
  ([CONTRIBUTING.md](CONTRIBUTING.md)).
- The suite is held on Import models too (`conformance/golden-import`), at 100% as Direct Lake is.

The plan rules are in [AGENTS.md](AGENTS.md), and the design is in [DESIGN.md](DESIGN.md).
