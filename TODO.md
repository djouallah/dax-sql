# To do

Nothing here blocks a release.

# Conformance queries still to write (each against Power BI's answer)

- [ ] The DAX Power BI's own visuals send: queries captured from Performance Analyzer (`__DS0`
  variables, TOPN with ROLLUPADDISSUBTOTAL for totals, KEEPFILTERS(TREATAS(...)) slicers,
  START AT paging, IGNORE and NONVISUAL together), over the suite's models.
- [ ] Model features no model here has (each a change to a model, as `limits` got detail rows
  and format string definitions):
  - [ ] user hierarchies, and ISINSCOPE / ISFILTERED on their levels;
  - [ ] calendar-based time intelligence (week calendars, custom periods);
  - [ ] auto date/time tables;
  - [ ] dynamic format strings on measures;
  - [ ] perspectives, translations and cultures;
  - [ ] field parameters of several columns.
- [ ] Security: row-level security keyed on USERPRINCIPALNAME(); object-level security on measures.
- [ ] Data, not only queries: time-only columns, dates before 1900, very long text, one column
  loaded with mixed types.
- [ ] Sort-by columns (Month Name by month number) under ORDER BY, TOPN, RANKX and the window
  functions.

# Polars (2.2.0, polars.yml green 2026-11-28)

- [ ] DAX's ERROR on Polars stays a blank in a branch no row takes: 2.2 computes postgres.js's
  err() (a failing cast of a value not known beforehand) in untaken branches inside the suite's
  queries (95 failed when it raised: 9f12f44 reverts it), though a lone CASE masks it.
- [ ] UTCNOW / UTCTODAY stay refused: on 2.2 `CAST(now() AT TIME ZONE 'UTC' AS TIMESTAMP)` is
  the local time unchanged.

# Speed at SF10 (scale.yml, DuckDB)

Measure a change with `ab.yml` (its SQL against its base's on one runner); scale.yml's times
move by a third from one runner to the next. `variants.yml` swaps the queries' constants for
values the data holds: a filter that keeps no row at SF10 says nothing of the SQL.

- [ ] `fuzz2-0109` 3 s at SF10 (hand 0.5 s; 15 s before 120913c): the RANKX's sums fused by the
  auto-exist tuple (class, colour), grouped before that mapping repeats them. Left: the level's
  and the rank's sums are separate groupings of the same rows.
- [ ] A value `duckdb.js` binds once as a list (`[body FOR dax_x IN [v]][1]`: currency, cydiv,
  SUBSTITUTE's k-th, PERCENTILE, a date as text, text as a date) written in place instead:
  DuckDB computes a repeated expression once (common subexpressions), and the list costs 1.7
  times that (20 M rows: 0.20 s against 0.12 s, DuckDB 2.0.1). Not a value that differs at each
  evaluation (random()) or holds a subquery: those keep the list.
- Not a target (a few times the hand's, which a compiler will not close): the fuzz3-0112,
  fuzz2-0043, fuzz3-0149, fuzz3-0139 group, 10–30 s, 3–4× the hand's.
- Not the SQL's (the hand file reads a fact of the data, not a constant): fuzz2-0006, fuzz2-0106,
  fuzz2-0145, fuzz2-0009, fuzz2-0013 (the calendar's last year has no sales).

# Open

- [ ] Issue #9 (feature request, left open).
- [ ] `isNullable: false` (a model's own declaration, `mayHoldNull`/`neverBlank`): declared on tpcds's
  19 never-blank columns (keys, `d_date_sk_1`, `date_dim`, the facts' item and order numbers; A/B
  46109989459, SF10), `fuzz2-0021` answered otherwise and `fuzz2-0005` raised the fixed decimal's
  overflow. Either a column holds NULLs at SF10, or the not-nullable path is wrong: find out which.
  (Its speed: none, 71.0 s against 70.8 s; a data check of blanks is not worth an option.)

# Mismatches on other engines (each a bug)

- [ ] SUMMARIZE's group filter on a many-to-many column: Power BI filters by the tuple of the
  groups, the plan by each column alone (edges `fuzz3-0063`, `fuzz3-0098`).
- [ ] An inline IF of a fixed decimal and a decimal number, multiplied: Power BI keeps the branch's
  fixed decimal (rounded to four places); a measure's IF is a decimal number. More probes first
  (`iterators-if-fixed-decimal-branch-times-double`, edges `fuzz3-0119`).
- [ ] SUMMARIZE's group filter under LASTNONBLANK of a CALCULATE: Power BI takes each product's
  last date with inventory in any year (`context-summarize-year-lastnonblank-inventory`,
  patterns `fuzz3-0007`).
- [ ] A value of two kinds typed per row (DuckDB's VARIANT), not text: Power BI keeps each row's
  number a number (the 4 variant-as-text queries).
- [ ] A value of two kinds compared with a number (contoso `fuzz3-0104`).

# Wave 2: T-SQL

- [ ] FIXED inside an aggregate's argument over calculation items
  (`iterators-calc-group-maxx-over-items`): tsql-format.js names each value in a scalar subquery,
  which SQL Server writes out at each use (about 90 KB of one expression), past its expression
  limit. Fewer nested names (the sign's branches each format the value again).

# Wave 3: Polars

- Polars 2.2.0 (pip), the suite in `polars.yml` through the unnested plan; the correlated plan
  beside it waits on pola-rs/polars#31059 and #31067 (an outer row read in a derived table).

# The query plan

- A shared grouping by a level key of many values and the dates (fuzz-0021: item price by date,
  for a TOTALYTD of a YoY) is nearly the fact's size: read again for each mapping it took 2.5
  times the two scans it replaced (A/B 46147114801, SF10). Without row counts the compiler cannot
  tell it from category by date (paper q5, 0.7 times): share only when the host says the key is
  small, or join the mappings tagged in one pass instead.

`DAX → query plan → optimizer (every engine) → Substrait → engine passes (only what one needs) → SQL`.

Done: Substrait (main) is the plan every dialect's SQL is written from (`planSql`: the plan
written as Substrait, read back), `compile()` for every dialect included; DataFusion gets SQL
as every engine does. DAX's runtime errors are in the plan (an `error` lambda in Substrait).

1. Done: the plan, as it is (`lower.js`, `plan-sql.js`, `explain.js`); every query of the
   suite answers through `planSql` on DuckDB as it does through `compile`.
2. Done: **decorrelation**, the correlated plan unnested top down (`unnest.js`,
   `{ unnest: true }`): no apply left on the suite; D read from the base rows, not the levels
   below (Fabric computes a CTE at each read). Its answers on DuckDB, Fabric, Polars
   and DataFusion in CI.
3. **The emitter's rewrites as passes**, one at a time, each checked against the plan as it
   is: fusion, filters on the scan, grouping below joins, sharing.
4. Done: `compile()` through the plan as Substrait on every dialect; `emit.js`, the writer before
   the plan, deleted (none of its rewrites was reached any more). Left: **Fabric's own pass** (a
   CTE computed again at each name).
