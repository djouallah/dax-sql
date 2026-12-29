# Agents working on dax-sql

**Mission: [SPEC.md](SPEC.md).** Follow apache/ossie main and improve conformance: DuckDB first,
then T-SQL, Polars, Spark SQL.

- **The plan is common and plain.** The query plan (and its Substrait) is simple operators any engine
  could run: scan, values, filter, project, distinct, aggregate, joins, union, window, sort/limit, and
  plain scalars (columns, literals, arithmetic, comparisons, CASE, COALESCE, named functions). No SQL
  text, no engine-specific constructs, no ad hoc nodes in it.
- **Engine tweaks go in the dialect.** A pass over the plan is only for what helps every engine.
  Anything for one engine is written in that engine's dialect, when it prints the plan as SQL.
- **Substrait is the plan.** Every dialect's SQL is read back from it; a plan that does not survive
  the round trip is a bug.
- **Power BI is the answer.** A query matches Power BI or it is a bug. No waivers, no "by design".
  When DAX's behavior is unclear, probe Power BI; don't guess.
- **Power BI's text limit is real.** Direct Lake keeps the first 32,764 characters of a text (an
  Import, 32,766), and sorting a longer one raises Power BI's page-size error. `LOAD_TEXT` in
  [src/passes/trim.js](src/passes/trim.js) is that limit, not an arbitrary number.
- **T-SQL has no Infinity or NaN.** Fabric's `FLOAT` cannot hold either, so a query that returns one
  comes back blank there: 7 of the suite's queries, an engine limit. They stay counted as misses.
  Settled: don't propose fixing them, or returning text or an error instead.
- **Don't touch the suite to pass it.** Queries and goldens (`conformance/`) are not edited to make
  dax-sql match.
- **DuckDB first**, then the other dialects.
- **Every change is a pull request; `PR verdict` decides.** Main takes no direct push. Work on a short
  branch, `gh pr create --fill`, then `gh pr merge --auto --merge`: it merges itself when green, and the
  branch goes. Red says why: fix that ([CONTRIBUTING.md](CONTRIBUTING.md)). An answer that changes needs a
  query main gets wrong. The label `accepted` is the owner's alone: an agent never sets it.
- **The gate is code too.** A change to it (`conformance/tools/pr`, `pr*.yml`) is followed by a run of
  `pr-selftest.yml`, which puts bad changes through it.
