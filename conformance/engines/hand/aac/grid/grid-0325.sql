-- b: dim_duid rows of the group that have hourly rows, each counted once
WITH a AS (SELECT d.Renewable, sum(f.mwh) AS a FROM fct_summary_hourly f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Renewable),
     b AS (SELECT Renewable, sum(RegCapMW) AS b FROM dim_duid WHERE DUID IN (SELECT DUID FROM fct_summary_hourly) GROUP BY Renewable)
SELECT a.Renewable, a.a, b.b FROM a LEFT JOIN b ON b.Renewable IS NOT DISTINCT FROM a.Renewable
