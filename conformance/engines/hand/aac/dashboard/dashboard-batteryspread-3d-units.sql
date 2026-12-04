-- Capture price (revenue over generation, 5-minute reads) and charging price, and their spread when both exist.
WITH f AS (
  SELECT CAST(s.mw AS DOUBLE) AS mw, CAST(s.price AS DOUBLE) AS price
  FROM fct_summary s JOIN dim_duid d ON d.DUID = s.DUID
  WHERE s.date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND d.Storage AND s.DUID IN ('HPR1', 'BALDHWF1')),
a AS (
  SELECT (sum(greatest(mw, 0) * price) / 12) / nullif(sum(greatest(mw, 0)) / 12, 0) AS sold,
         sum(least(mw, 0) * price) / nullif(sum(least(mw, 0)), 0) AS bought
  FROM f)
SELECT sold, bought, CASE WHEN sold IS NOT NULL AND bought IS NOT NULL THEN sold - bought END FROM a
