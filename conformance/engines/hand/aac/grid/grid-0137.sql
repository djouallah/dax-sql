-- b: DIVIDE(100 * curtailed, available) over the state's DUIDs' curtailment rows; blank when none or 0
WITH a AS (SELECT State, sum(RegCapMW) AS a FROM dim_duid GROUP BY State),
     b AS (SELECT d.State, sum(c.curtailed_mwh) AS cur, sum(c.available_mwh) AS av
           FROM fct_curtailment c JOIN dim_duid d ON d.DUID = c.DUID GROUP BY d.State)
SELECT a.State, a.a, CASE WHEN b.av IS NULL OR b.av = 0 THEN NULL ELSE 100 * coalesce(b.cur, 0) / b.av END AS b
FROM a LEFT JOIN b ON b.State IS NOT DISTINCT FROM a.State
