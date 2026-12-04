SELECT d.State, count(*) AS a,
  (SELECT sum(f.mwh) FROM fct_summary_hourly f JOIN dim_duid x ON x.DUID = f.DUID WHERE x.State IS NOT DISTINCT FROM d.State) AS b
FROM dim_duid d GROUP BY d.State
