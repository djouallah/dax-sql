SELECT f.DUID, count(DISTINCT d.DUID) AS v FROM fct_summary_daily f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY f.DUID
