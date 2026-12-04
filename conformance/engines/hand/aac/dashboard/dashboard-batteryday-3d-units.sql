-- By interval of the day: discharge and charge MW over the days with output, and the average price seen
-- (fixed decimals: a quotient of them keeps four places).
WITH f AS (
  SELECT s.time, s.date, CAST(s.mw AS DOUBLE) AS mw, CAST(s.price AS DOUBLE) AS price
  FROM fct_summary s JOIN dim_duid d ON d.DUID = s.DUID
  WHERE s.date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND d.Storage AND s.DUID IN ('HPR1', 'BALDHWF1'))
SELECT time,
       round(sum(greatest(mw, 0)) / count(DISTINCT date), 4),
       round(sum(least(mw, 0)) / count(DISTINCT date), 4),
       round(avg(price), 4)
FROM f GROUP BY time ORDER BY time
