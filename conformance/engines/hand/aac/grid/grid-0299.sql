SELECT d.Renewable, sum(d.RegCapMW) AS a,
  (SELECT sum(f.mwh) FROM fct_summary_hourly f JOIN dim_duid x ON x.DUID = f.DUID WHERE x.Renewable IS NOT DISTINCT FROM d.Renewable) AS b
FROM dim_duid d GROUP BY d.Renewable
