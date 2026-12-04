-- By fuel, not storage, dates 2026-07-28 to 2026-08-11 on the calendar (no 5-minute filter): whole days from
-- fct_summary_daily, the 5-minute rows after the newest whole day added; capture price = revenue / generation,
-- share of the generation of every fuel selected; kept when volume > 0 and share >= 0.5.
WITH last AS (SELECT max(date) AS d FROM fct_summary_daily),
u AS (
  SELECT d.FuelSourceDescriptor AS fuel, CAST(x.output_mwh AS DOUBLE) AS gen, CAST(x.revenue AS DOUBLE) AS rev
  FROM fct_summary_daily x JOIN dim_duid d ON d.DUID = x.DUID
  WHERE x.date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11' AND NOT coalesce(d.Storage, false) AND d.DUID IN ('HPR1', 'BALDHWF1')
  UNION ALL
  SELECT d.FuelSourceDescriptor, greatest(CAST(s.mw AS DOUBLE), 0) / 12, greatest(CAST(s.mw AS DOUBLE), 0) * CAST(s.price AS DOUBLE) / 12
  FROM fct_summary s JOIN dim_duid d ON d.DUID = s.DUID, last
  WHERE s.date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11' AND s.date > last.d AND NOT coalesce(d.Storage, false) AND d.DUID IN ('HPR1', 'BALDHWF1')),
g AS (SELECT fuel, sum(gen) AS gen, sum(rev) AS rev FROM u GROUP BY fuel),
t AS (SELECT sum(gen) AS tot FROM u)
SELECT fuel, rev / nullif(gen, 0) AS capture, gen AS volume, 100 * gen / nullif(tot, 0) AS share
FROM g, t
WHERE gen > 0 AND 100 * gen / nullif(tot, 0) >= 0.5
ORDER BY capture NULLS FIRST, fuel NULLS FIRST
