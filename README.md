# dax-sql

Initially written by [N.S. Devaraj](https://github.com/nsdevaraj).

Compiles a DAX or SQL query over a semantic model to one SQL `SELECT` for DuckDB, Polars, T-SQL (Fabric) or DataFusion. No dependencies. `npm install dax-sql`; API, example and everything it does in [DESIGN.md](DESIGN.md); anything not there is not implemented.

![How dax-sql works: .bim, TMDL or Ossie YAML and a DAX, SQL or Ossie query in; the DAX compiler; a Substrait plan; one SQL SELECT for DuckDB, Polars, T-SQL or DataFusion; answers tested against Power BI's](docs/how-it-works.svg)

## Power BI's behavior

dax-sql returns the same results as Power BI, on every engine, for both DAX and SQL queries. We check this by running the same queries in Power BI and comparing ([conformance/](conformance/README.md)); Apache Ossie's test cases are included. Blanks (`NULL`) work the Power BI way, not the SQL way: blank + 1 = 1, blank × 2 = blank, blank = 0 is true, and a blank key joins to a blank key.

## API contract

The API is fixed: function names, options, result format, dialects and error codes (`SYNTAX`, `SEMANTIC`, `ERROR`, `INPUT`, and `CATALOG` for semantic views). Changing any of these needs a new version ([details](DESIGN.md#contract)). The generated SQL is not part of the contract. It can change in any release as the compiler improves; the results stay the same. The compiler never looks at the data, so a query can return the right answer and still be slow.

## Limitations

- The only guarantee is the test suite ([conformance/](conformance/README.md)), and not every query of it matches Power BI's answer; the latest CI run, per engine: [![DuckDB](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.DuckDB&label=DuckDB&color=informational)](https://djouallah.github.io/dax-sql/) [![Fabric DWH](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.FabricDWH&label=Fabric%20DWH&color=informational)](https://djouallah.github.io/dax-sql/) [![Polars](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.Polars&label=Polars&color=informational)](https://djouallah.github.io/dax-sql/) [![DataFusion](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.DataFusion&label=DataFusion&color=informational)](https://djouallah.github.io/dax-sql/). Nothing guarantees a query outside the suite.
- Each query matches Power BI or it does not; one that does not is a bug, whatever the reason.
