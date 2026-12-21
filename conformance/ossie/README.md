# OSSIE_SQL_2026 expression conformance suite

Black-box conformance for Apache Ossie's portable expression language (`OSSIE_SQL_2026`,
`apache/ossie/core-spec/expression_language.md`) and separately identified semantic-view
extensions, kept separate from `conformance/queries/` and
`conformance/golden/` (which are strictly Power BI Direct Lake DAX).

## Contents

- [expressions.ossie.yaml](expressions.ossie.yaml): an Apache Ossie `0.3.0.dev0` semantic model
  exercising every `OSSIE_SQL_2026` string, trim, regex, split, math, trigonometric, conditional,
  predicate, cast, date/time, format, window, and aggregate function.
- [related-filter.ossie.yaml](related-filter.ossie.yaml): a semantic-view extension to the
  portable model. Four `related-filter/` cases check a metric's `FILTER` against a related
  dataset, including a mixed predicate, unfiltered totals, missing keys and NULL labels.
  They compare `AGG` queries to native `LEFT JOIN` and `FILTER` SQL. The extension is not
  part of Apache's portable validation: Layer 3 requires a same-dataset predicate.
- [data/items.csv](data/items.csv): deterministic 9-row fixture covering NULL propagation, empty
  strings, internal whitespace, delimiters, rounding ties, leap/boundary dates, milliseconds,
  and single-row / all-NULL groups.
- [cases.mjs](cases.mjs): 169 cases covering field and metric expressions and Layer 2 SQL
  queries, with independent native DuckDB reference SQL.
- [run.mjs](run.mjs): compiles both model files together through `formats/ossie.js` + `src/`
  (Substrait round-trip) and checks actual executed rows on DuckDB, Polars, Spark SQL (LakeSail
  Sail), or T-SQL (Microsoft Fabric).

## Running

```sh
node conformance/ossie/run.mjs --dialect duckdb --plan all
node conformance/ossie/run.mjs --dialect duckdb --plan all --grep '^related-filter/'
node conformance/ossie/run.mjs --dialect polars
node conformance/ossie/run.mjs --dialect sparksql
node conformance/ossie/run.mjs --dialect tsql
```

## CI Gates

- **Apache Ossie spec validation** (`.github/workflows/ossie.yml`): validates both
  `expressions.ossie.yaml` and its `ossieToTmsl` -> `tmslToOssie` round-trip with
  `apache/ossie/validation/validate.py`.
- **Substrait validation** (`.github/workflows/conformance.yml`): round-trips every case
  (`substrait-roundtrip.mjs`) and validates plans that need no DuckDB extensions against
  `substrait-io/substrait` `main` (`substrait_check.py`).
- **Execution conformance**: DuckDB (`correlated`, `unnest`, `optimized`) is gated on every push
  in `.github/workflows/ossie-query.yml`; Polars, Spark SQL (LakeSail), and T-SQL (Fabric) run
  in `polars.yml`, `sparksql.yml`, and `tsql.yml`.
