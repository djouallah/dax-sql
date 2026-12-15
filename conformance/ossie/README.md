# OSSIE_SQL_2026 expression conformance suite

Black-box conformance for Apache Ossie's portable expression language (`OSSIE_SQL_2026`,
`apache/ossie/core-spec/expression_language.md`), kept separate from `conformance/queries/` and
`conformance/golden/` (which are strictly Power BI Direct Lake DAX).

## Contents

- [expressions.ossie.yaml](expressions.ossie.yaml): an Apache Ossie `0.3.0.dev0` semantic model
  exercising every `OSSIE_SQL_2026` string, trim, regex, split, math, trigonometric, conditional,
  predicate, cast, date/time, format, window, and aggregate function.
- [data/items.csv](data/items.csv): deterministic 9-row fixture covering NULL propagation, empty
  strings, internal whitespace, delimiters, rounding ties, leap/boundary dates, milliseconds,
  and single-row / all-NULL groups.
- [cases.mjs](cases.mjs): 155 atomic conformance cases (one per `OSSIE_SQL_2026` field/metric
  expression plus SQL `GROUP BY ALL`) and their native DuckDB reference SQL encoding
  `expression_language.md` semantics.
- [run.mjs](run.mjs): compiles `expressions.ossie.yaml` through `formats/ossie.js` + `src/`
  (Substrait round-trip) and checks actual executed rows on DuckDB, Polars, Spark SQL (LakeSail
  Sail), or T-SQL (Microsoft Fabric).

## Running

```sh
node conformance/ossie/run.mjs --dialect duckdb --plan all
node conformance/ossie/run.mjs --dialect polars
node conformance/ossie/run.mjs --dialect sparksql
node conformance/ossie/run.mjs --dialect tsql
```

## CI Gates

- **Apache Ossie spec validation** (`.github/workflows/ossie.yml`): validates both
  `expressions.ossie.yaml` and its `ossieToTmsl` -> `tmslToOssie` round-trip with
  `apache/ossie/validation/validate.py`.
- **Substrait validation** (`.github/workflows/conformance.yml`): exports Substrait plans for
  every case and validates them against `substrait-io/substrait` `main` (`substrait_check.py`)
  and `substrait-roundtrip.mjs`.
- **Execution conformance**: DuckDB (`correlated`, `unnest`, `optimized`) is gated on every push
  in `.github/workflows/ossie-query.yml`; Polars, Spark SQL (LakeSail), and T-SQL (Fabric) run
  in `polars.yml`, `sparksql.yml`, and `tsql.yml`.
