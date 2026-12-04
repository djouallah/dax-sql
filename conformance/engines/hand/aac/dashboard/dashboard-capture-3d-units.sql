-- By fuel, not storage, fct_summary dates 2026-08-09 to 2026-08-11 (a 5-minute filter: the 5-minute rows only):
-- capture price = revenue / generation, share of the generation of every fuel selected; kept when volume > 0
-- and share >= 0.5.
WITH u AS (
  SELECT d.FuelSourceDescriptor AS fuel, greatest(CAST(s.mw AS DOUBLE), 0) / 12 AS gen,
         greatest(CAST(s.mw AS DOUBLE), 0) * CAST(s.price AS DOUBLE) / 12 AS rev
  FROM fct_summary s JOIN dim_duid d ON d.DUID = s.DUID
  WHERE s.date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND NOT coalesce(d.Storage, false) AND s.DUID IN ('HPR1', 'BALDHWF1')),
g AS (SELECT fuel, sum(gen) AS gen, sum(rev) AS rev FROM u GROUP BY fuel),
t AS (SELECT sum(gen) AS tot FROM u)
SELECT fuel, rev / nullif(gen, 0) AS capture, gen AS volume, 100 * gen / nullif(tot, 0) AS share
FROM g, t
WHERE gen > 0 AND 100 * gen / nullif(tot, 0) >= 0.5
ORDER BY capture NULLS FIRST, fuel NULLS FIRST
