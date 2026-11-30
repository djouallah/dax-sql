# dax-sql

Initially written by [N.S. Devaraj](https://github.com/nsdevaraj).

Compiles a DAX or SQL query over a semantic model to one SQL `SELECT` for DuckDB, Polars, T-SQL (Fabric) or DataFusion. No dependencies. `npm install dax-sql`; API, example and everything it does in [DESIGN.md](DESIGN.md); anything not there is not implemented.

![How dax-sql works: .bim, TMDL or Ossie YAML and a DAX, SQL or Ossie query in; the DAX compiler; a Substrait plan; one SQL SELECT for DuckDB, Polars, T-SQL or DataFusion; answers tested against Power BI's](docs/how-it-works.svg)

DAX is tested against Power BI's answers ([conformance/](conformance/README.md)), SQL too, Apache Ossie's compliance cases among it; blanks are DAX's in SQL too (`NULL + 1` is 1, a NULL key meets a NULL key), as Power BI answers. Errors: `SYNTAX`, `SEMANTIC`, `ERROR` (a query that does not work), `INPUT`; `CATALOG` for semantic views. The API is a strict [contract](DESIGN.md#contract); the SQL it writes is not, and keeps getting better.

## Generated SQL

The SQL is written by a compiler that sees the model and the query, never the data: no row counts, no cardinalities, no statistics. It writes the same SQL whatever the data, and it can be correct and still be slow. A native engine plans with the data in view; here, the engine's optimizer has to make up for it.

## Limitations

- The only guarantee is the test suite ([conformance/](conformance/README.md)), and not every query of it matches Power BI's answer; the latest CI run, per engine: [![DuckDB](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.DuckDB&label=DuckDB&color=informational)](https://djouallah.github.io/dax-sql/) [![Fabric DWH](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.FabricDWH&label=Fabric%20DWH&color=informational)](https://djouallah.github.io/dax-sql/) [![Polars](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.Polars&label=Polars&color=informational)](https://djouallah.github.io/dax-sql/) [![DataFusion](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.DataFusion&label=DataFusion&color=informational)](https://djouallah.github.io/dax-sql/). Nothing guarantees a query outside the suite.
- Each query matches Power BI or it does not; one that does not is a bug, whatever the reason.
