-- every Renewable value of dim_duid; b over its fct_summary_daily rows
WITH a AS (SELECT Renewable, count(*) AS a FROM dim_duid GROUP BY Renewable),
     b AS (SELECT d.Renewable, avg(f.output_mwh) AS b FROM fct_summary_daily f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Renewable)
SELECT a.Renewable, a.a, b.b FROM a LEFT JOIN b ON b.Renewable IS NOT DISTINCT FROM a.Renewable
