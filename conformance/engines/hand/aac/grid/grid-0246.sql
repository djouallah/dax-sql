-- per DUID of fct_summary_hourly: the dim_duid rows it reaches
SELECT f.DUID, count(DISTINCT d.DUID) AS v FROM fct_summary_hourly f LEFT JOIN dim_duid d ON d.DUID = f.DUID GROUP BY f.DUID
