# The contract, in full

A black-box conformance suite for DAX engines. A test is a Tabular model, its data and a DAX
query. The expected rows are what **Power BI** answers for that query, on that model and
data. No one works them out by hand.

An engine takes the test through an **adapter**: the suite hands the adapter the model, the
data and the query, and compares the rows that come back. Nothing here knows how any engine
works, and the queries are written without looking at one.

## The contract

**A model** is a folder `models/<model>/`:

- `model.bim`: the Tabular model, as TMSL (the JSON Power BI and Analysis Services use).
  Tables that hold data have one partition, of type `entity`, whose `entityName` names its
  file.
- `ossie.yaml` (optional): the same model as [Apache Ossie](https://github.com/apache/ossie):
  a measure is a metric in Ossie's portable SQL where it says the same there and in the DAX
  dialect where not, and what Ossie has no place for (a relationship's filter direction, format
  strings, ...) is in `POWER_BI` extensions. It is for engines that read Ossie. The goldens are
  Power BI's answers on `model.bim`.
- `data/<entityName>.csv`: the table's rows, in this format:
  - a header line of the source column names;
  - every text value quoted, `""` inside a quoted value standing for one `"`;
  - a blank as an empty, unquoted field;
  - dates as `YYYY-MM-DD`, or `YYYY-MM-DD HH:MM:SS` when they have a time;
  - booleans as `true`/`false`;
  - numbers as JavaScript writes them.

**A query** is a file `queries/<model>/<family>/<id>.dax`: one `EVALUATE` query (with
`DEFINE` if it needs one). It can open with header comments:

```dax
// note: what the query tests
// roles: France, Bikes
EVALUATE ...
```

`roles` runs the query as a member of those roles of the model (row-level security).
`expect: error` says the query tests a rule of DAX that makes Power BI reject it: the engine
must reject it too.

**An answer** is the query's result: its columns, in order, and its rows, each a list of
values in the columns' order:

- numbers as numbers, including whole numbers past 2^53 (write the exact digits, not text);
- text as text;
- booleans as `true`/`false`;
- a blank as `null`;
- dates as text, in the same form as the data.

### The adapter protocol

The adapter is a command. The runner calls it once, with the path of a request file:

```
<adapter command> <request.json>
```

```json
{ "version": 1,
  "queries": [{ "id": "patterns/time/time-ytd", "model": "/abs/models/patterns/model.bim",
                "data": "/abs/models/patterns/data", "dax": "EVALUATE ...", "roles": null }] }
```

It writes one JSON object per line to stdout, one for each query, in any order:

```json
{ "id": "patterns/time/time-ytd", "columns": ["'Date'[Year]", "[Sales]"], "rows": [[2024, 1234.5]] }
{ "id": "patterns/gaps/gaps-path", "error": "DAX: function PATH" }
```

A request may give a query a `semantics`: `"import"`, the model held as an Import one (the runner's
`--import`). An engine that has only one way of holding a model can ignore it.

Column names are informative. Answers are compared by position. A query of several `EVALUATE`s
is answered `{ "id": ..., "results": [{ "columns": [...], "rows": [...] }, ...] }`, one for each, in order.

### How answers are compared

- **Values:** whole numbers compare exactly. Some older answers were written through
  JavaScript doubles. Where a column's large integers all round-trip through `Number`,
  they retain the relative 1e-9 tolerance of doubles. If any integer would lose digits,
  the runner compares the column's integers exactly. Everything else must be exactly equal.
- **Order:** rows are compared in order when the query has `ORDER BY`, and as a multiset
  otherwise.
- **Errors:** when Power BI rejects a query that says `expect: error`, an error from the engine
  is Power BI's answer: the engine's own rejection, not a query its compiler does not compile yet
  (an adapter's `ERROR: … does not work yet`), a call it does not take (`INPUT:`, `TOO_LARGE:`,
  `CATALOG:`), a timeout or no answer. A query
  Power BI rejects without saying so is a query to fix.

Each query works or it does not. It works when the engine gives Power BI's answer. Anything else
does not: other rows, an error where Power BI answered, no Power BI answer for the query yet.

## Running it

```sh
node runner/run.mjs --adapter "<command>" [--model m] [--family f] [--grep regex] [--report report.json]
```

Each query works or it does not, as above. There is no list of excused queries. The exit code is 1 when one does not
match.

The engines tested here are under `engines/`.

| Engine | Adapter | Run |
|---|---|---|
| dax-sql (this repo) | `engines/dax-sql/adapter.mjs <repo root>`: compiles each query with that checkout and runs the SQL on DuckDB. Model `dateTime` columns load as `TIMESTAMP` and narrow to `DATE` for day arithmetic only if no row has a time of day. | The `Conformance` workflow (repo root), on every push |
| dax-sql, T-SQL | `engines/dax-sql-tsql/adapter.mjs <repo root>`: compiles each query as T-SQL and runs it on a Fabric lakehouse's SQL endpoint, over the suite's data as the lakehouse's Delta tables (`lakehouse.py`) | `tsql.yml`, on a push that changes the compiler or the suite, through the Oracle's federated login |

## Power BI, the oracle

`golden/<model>/<family>.json` holds Power BI's answers, by query id:
`{ hash, columns, rows }`, or `{ hash, error }`. The hash covers everything the answer
depends on:

- the query and its roles;
- the model's structure and data;
- the measures the query reaches.

A golden whose hash differs is stale.

`golden-import/` holds what Power BI answers when the same model is an Import one, by the same ids and
hashes: `{ hash, same: true }` where that is the Direct Lake answer, else the answer itself. About one query
in seven differs, mostly by the blank row. `node runner/run.mjs --import` holds an engine to them.

A golden with a `pr` number is Power BI's answer to a query of an open pull request, there before the query is.

The `Oracle` workflow (manual, since it costs capacity) does the rest:

1. It writes each model's rows to the lakehouse `TSQL_DB` as Delta tables
   (`oracle/lakehouse_env.py`), and publishes each model to a Fabric workspace as a Direct Lake
   model over them, with no fallback to DirectQuery (`oracle/export.mjs`): Direct Lake is the
   Power BI dax-sql answers for. A model holds no calculated column and no calculated table built
   from its tables, which Direct Lake does not have.
2. It refreshes (frames) the model, and asks it over XMLA every query whose golden is missing, stale or an error
   (`oracle/oracle.py`).
3. It commits the goldens.

With `import`, it asks Import models instead, for `golden-import/`.

Goldens are never written by hand.

**Setup** for the workflow:

- repository variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `WS_ID` and `TSQL_DB` (the workspace's lakehouse the Delta tables go to, the T-SQL suite's);
- a federated credential on that app registration for
  `repo:djouallah/dax-sql:ref:refs/heads/main`;
- the app able to create items in the workspace. The published model makes it a member of every
  role, since Power BI applies a query's roles over XMLA only to a member of them;
- XMLA reads enabled on the workspace's capacity.

## Writing queries

- **Valid DAX for Power BI.** A query Power BI rejects comes back `invalid`.
- **No expected values.** Power BI gives them.
- **Deterministic:** no `NOW`, `TODAY`, `UTCNOW` or `RAND`. With `ORDER BY`, order on columns
  that make the order total.
- **Text:** Power BI compares text without regard to case. Rely on that only in a query that
  tests it.
- **Hard DAX.** Write what real models' measures and Power BI's visuals ask, whether or not
  any engine handles it today:
  - nested iterators and context transition;
  - filter interactions;
  - relationships;
  - time intelligence;
  - the query shapes visuals write.
- **One idea per query**, said in `note`. Ids are `<family>-<short-kebab-name>`, and unique
  across the suite.
- **Small results:** at most a few hundred rows.

## Models

- **`patterns`**: a sales model in the manner of SQLBI's DAX Patterns, about 9,000 rows.
  `tools/patterns/build.mjs` writes it from a seeded generator, and measures go in
  `tools/patterns/measures/<family>.js`. It has:
  - three years of dates with fiscal and ISO-week columns;
  - a product snowflake;
  - customers with cohorts;
  - sales with an inactive delivery-date relationship;
  - a budget at category × month (many-to-many to Date);
  - month-end inventory snapshots;
  - a parent-child employee hierarchy;
  - a customer/account bridge;
  - daily exchange rates;
  - a disconnected segments table;
  - a calculation group, a field parameter and two roles;
  - fact rows whose product or customer is missing.
- **`contoso`**: the small sales model of dax-sql's own tests (`test/fixtures/contoso.js`), 11
  sales, with an inactive ship-date relationship, a many-to-many on the city, calculated
  tables, two calculation groups, a field parameter, roles with row- and object-level security,
  and a parent-child table (`tools/contoso/build.mjs`).
- **`edges`**: a small model whose data and relationships are awkward on purpose: a
  bidirectional many-to-one, a many-to-many on a brand, a three-level snowflake, a one-to-one,
  fact keys that are NULL, empty or unknown, text with trailing spaces (`tools/edges/build.mjs`).
- **`aac`**: the semantic model of analytics-as-code (Australia's electricity market), as its
  Apache Ossie file and as TMSL, on a sample of its data (`tools/aac/build.mjs`).
- **`tpcds`**: the TPC-DS store_sales model of direct-lake-parquet-layout, on a sample
  (`tools/tpcds/build.mjs`).

Each is built by `npm run build:<model>` in `conformance/` (`npm run build` for `patterns`).
