# dax-sql

[![DuckDB](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.DuckDB&label=DuckDB&color=informational)](https://djouallah.github.io/dax-sql/) [![Fabric DWH](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.FabricDWH&label=Fabric%20DWH&color=informational)](https://djouallah.github.io/dax-sql/) [![Polars](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.Polars&label=Polars&color=informational)](https://djouallah.github.io/dax-sql/) [![LakeSail](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdjouallah.github.io%2Fdax-sql%2Fresults.json&query=%24.badges.LakeSail&label=LakeSail&color=informational)](https://djouallah.github.io/dax-sql/)

Compiles a DAX or SQL query over a semantic model to one SQL `SELECT` for DuckDB, Polars, T-SQL (Fabric) or Spark SQL (LakeSail Sail). No dependencies. `npm install dax-sql`; API, example and everything it does in [DESIGN.md](DESIGN.md); anything not there is not implemented.

![How dax-sql works: .bim, TMDL or Ossie YAML and a DAX, SQL or Ossie query in; the DAX compiler; a Substrait plan; one SQL SELECT for DuckDB, Polars, T-SQL or Spark SQL; answers tested against Power BI's](docs/how-it-works.svg)

## Compiler behavior

Each expression follows its own language, even in a mixed model. Adding a DAX measure does not change how an Ossie SQL field is evaluated.

- **Ossie SQL expressions** follow Ossie SQL semantics: `NULL - 1` is `NULL`.
- **DAX expressions** follow Power BI semantics: `BLANK() - 1` is `-1`, blank × 2 = blank, blank = 0 is true.
- **Surrounding SQL queries** use SQL conventions: `GROUPING()` returns `0` for detail rows and `1` when the column is rolled up.

The DAX engine handles filter context, relationships and totals:
- every dimension has its [blank row](DESIGN.md#the-blank-row) unless its relationships rely on referential integrity, as Direct Lake does
- a blank key joins to a blank key

## Generated SQL

The compiler never looks at the data, so a query can return the right answer and still be slow, sometimes very slow :) Generating good SQL is very hard, even for AI, but it will get better.

## Credits & third-party datasets

- **SQLBI** — [Contoso Data Generator V2](https://github.com/sql-bi/Contoso-Data-Generator-V2-Data) (MIT License) for the Contoso V2 Parquet benchmark datasets, and [DAX Patterns](https://www.daxpatterns.com/) for the canonical DAX patterns used in the `patterns` and `sqlbi` benchmark suites.
- **TPC** — TPC-DS schema and data generation (via DuckDB's `dsdgen`) used in `scale.yml`.
- **Apache Ossie** — [apache/ossie](https://github.com/apache/ossie) open semantic model specification.
- **Substrait** — [substrait-io/substrait](https://github.com/substrait-io/substrait) cross-language query plan specification.
- Initially written by [N.S. Devaraj](https://github.com/nsdevaraj).
