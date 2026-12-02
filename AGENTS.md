# Agents working on dax-sql

**Mission: [SPEC.md](SPEC.md).** Follow apache/ossie main and improve conformance: DuckDB first,
then T-SQL, Polars, DataFusion.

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
- **Don't touch the suite to pass it.** Queries and goldens (`conformance/`) are not edited to make
  dax-sql match.
- **DuckDB first**, then the other dialects.
- **CI is the check.** Push and read the workflows; `stable` is the commit CI vouches for.
