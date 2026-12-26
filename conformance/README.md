A black-box conformance suite for DAX engines: a Tabular model, its data and a DAX
query in; the engine's rows out, compared with what Power BI answers.

## Contract

- **In:** `models/<model>/` (`model.bim` and its data as CSV), and `queries/<model>/<family>/<id>.dax`.
- **Out:** the engine's adapter answers each query with `{ id, columns, rows }`, or `{ id, error }`.
- **Expected:** `golden/`, Power BI's answers, written only by the `Oracle` workflow.
- **Outcome:** `match` or `notMatch`, for every engine. No list excuses a difference; missing or stale goldens, empty selections and adapter failures do not match.

Details, and how to run it: [CONTRACT.md](CONTRACT.md).

The manual [Iceblood workflow](../.github/workflows/iceblood.yml) runs unchanged DuckDB SQL
on Iceblood over Parquet. DuckDB prepares the input, not the candidate answers. Leave `grep`
empty for full DAX and Ossie reports; a filter runs DAX diagnostics only. Pages lists
Iceblood only when the full run matches every DAX query and both plans of every Ossie case.

## Known limitations

- A golden is what Power BI answered on the day the Oracle ran; a service update can change it.
- Eight models: `patterns`, `contoso`, `edges`, `aac` (analytics-as-code), `tpcds`
  (direct-lake-parquet-layout's TPC-DS store_sales), the two on a data sample, and `scott`,
  `retail` and `stores`, Apache Ossie's compliance data and models with its cases and the view
  expander's grid as DAX (`tools/ossie/build.mjs`).
