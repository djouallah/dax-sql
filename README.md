# dax-sql

Initially written by [N.S. Devaraj](https://github.com/nsdevaraj).

Compiles a DAX or SQL query over a semantic model to one SQL `SELECT` for DuckDB or Polars. No dependencies. `npm install dax-sql`; API, example and everything it does in [DESIGN.md](DESIGN.md); anything not there is not implemented.

![How dax-sql works: .bim, TMDL or Ossie YAML and a DAX, SQL or Ossie query in; the DAX compiler; a Substrait plan; one SQL SELECT for DuckDB; answers tested against Power BI's](docs/how-it-works.svg)

DAX is tested against Power BI's answers ([conformance/](conformance/README.md)), SQL too, Apache Ossie's compliance cases among it; blanks are DAX's in SQL too (`NULL + 1` is 1, a NULL key meets a NULL key), as Power BI answers. Errors: `SYNTAX`, `SEMANTIC`, `UNSUPPORTED`, `INPUT`; `CATALOG` for semantic views. The API is a strict [contract](DESIGN.md#contract); the SQL it writes is not, and keeps getting better.

## Open compatibility gaps

- DuckDB text predicates ignore case. Ordering uses ICU word-sort keys for the model culture; grouping still uses native collation. Trailing spaces are dropped only in the columns `trailingSpaces` names (`trailingSpacesCheck()` finds them).
- A column mixing numbers and text comes back as text; outside DuckDB a date minus a date comes back as days. `IFERROR` returns its first argument. Values come back unformatted; `FORMAT` is en-US, with a constant pattern. `PATH` walks at most 32 levels: a deeper row's path is blank.
- Outside DuckDB, a dimension listed alone can omit the relationship's blank row.
