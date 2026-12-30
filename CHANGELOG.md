# Changelog

Each version's section is the text of its [GitHub release](https://github.com/djouallah/dax-sql/releases). The notes of 0.3.0 are there only. A `v*` tag with no section here is not published (`.github/workflows/publish.yml`).

## 0.7.0 (2026-12-30)

`npm install dax-sql@0.7.0`

The suite is now 8,468 queries answered by Power BI. DuckDB, Polars and Spark SQL match all of them. T-SQL matches 8,460: the other 8 return Infinity or NaN, which Fabric's `FLOAT` cannot hold.

### New

- **Import models:** `createCompiler(model, { semantics: 'import' })` answers as an Import model does. A table has a blank row only where a key is missing, stored text loses its trailing spaces, and `TOPNSKIP` pages the stored rows. Direct Lake is still the default. The whole suite is held to Power BI's Import answers too, on DuckDB. (#78, #80, #86)

### Answers that change, to match Power BI

- **Currency:** sums, additions and multiplication by a whole number wrap at the 64-bit limit, as Power BI's do. Division is worked in ten-thousandths. (#77, #81, #87, #88, #89, #90, #91)
- **Column names:** with `columnNames: 'dax'`, a name given in `SELECTCOLUMNS` or `ADDCOLUMNS` is the name you get back, not the source column's. (#74)
- **Dates:** constant datetimes are rounded to 1/300 of a second (#76). A filter on a calendar's day replaces the filters on its other periods (#82). `DATESINPERIOD` handles a start day the calendar lacks.
- **Whole numbers:** `QUOTIENT` divides as doubles (#75). Text converted to a whole number keeps every digit past 2^53 (#79).
- **`RANKX`** over a calendar ranks under the filters that context transition leaves. (#85)

### Upgrading

- **Polars:** the SQL is written for Polars main at `e6f98ba3`. Polars 2.2.0 cannot run all of it.

## 0.6.0 (2026-12-28)

`npm install dax-sql@0.6.0`

### New

- **`mixedCase`**, a third fact about the data beside `orphans` and `trailingSpaces`. When it says no key matches another only by ignoring case, text keys are joined as stored. `factsCheck()` answers it. Text joins on DuckDB had been slower since 0.4.0 (#68). It has no effect on T-SQL.

### Fixed

- A relationship can use a calculated column as its key.
- A number less a date is worked out from the date's serial number.
- DuckDB: a fact limited by a date read from another table is filtered as it is scanned, not after its joins. Sorting by a text column computes each distinct text's key once.
- Polars: a division is exact, so equal quotients tie in `RANKX`.
- Apache Ossie: a wide table filter that is not a boolean expression is `E_INVALID_QUERY`.

## 0.5.0 (2026-12-23)

`npm install dax-sql@0.5.0`

### New

- **Apache Ossie SQL:** every function of `OSSIE_SQL_2026`, and metrics with a window (`OVER`).
- **`aiContext`:** `describe()`, `SHOW SEMANTIC` and `DESCRIBE SEMANTIC VIEW` give a model's `ai_context`, and that of its tables, columns and measures.

### Changed

- `GROUPING()` in a SQL query returns 0 or 1, not a boolean.
- A SQL query over an Ossie model with no DAX in it compares, groups and sorts text as the engine does. Any DAX in the model or the query keeps Power BI's rules.
- Every engine is given the same query plan. `{ correlated: true }` is still accepted, and gives that plan.

### Fixed

- An imported `CASE WHEN` over two NULLs keeps SQL's NULL rules. Reported by @dddmityaMD. (#60)

## 0.4.0 (2026-12-14)

`npm install dax-sql@0.4.0`

### Breaking

- **`dialect: 'datafusion'` and `DataFusionDialect` are gone.** `dialect: 'sparksql'` and `SparkSqlDialect` are new: Spark SQL, tested on LakeSail Sail.
- **The blank row is Direct Lake's.** A table on the one side of a relationship has one whatever its keys hold, unless all its relationships rely on referential integrity. `orphans` no longer decides it.
- **`trailingSpaces` means something else.** Trailing spaces are kept, as Direct Lake keeps them. The option now marks a text column with a value past 32,764 characters, which is read cut there.

### New

- **DAX functions:** the financial functions, the statistical distributions and the `INFO` functions.
- **Facts:** `setFacts()` updates them on a compiler you already have. `factsCheck()` can check only some of them (`only`) or only what changed (`previous`, `changes`).
- **Options:** `tableRows` (about how many rows a table holds, for speed), `probes` (the host looks up a filter's keys first) and `userObjectId` (the value of `USEROBJECTID()`).
- **`planSqlAll()`** gives the SQL of each `EVALUATE`.
