-- groups with fct_summary_daily rows; b over the units those rows reach, each once
WITH a AS (SELECT d.Renewable, avg(f.output_mwh) AS a FROM fct_summary_daily f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Renewable),
     b AS (SELECT Renewable, sum(StorageMWh) AS b FROM dim_duid WHERE DUID IN (SELECT DUID FROM fct_summary_daily) GROUP BY Renewable)
SELECT a.Renewable, a.a, b.b FROM a LEFT JOIN b ON b.Renewable IS NOT DISTINCT FROM a.Renewable
