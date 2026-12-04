SELECT d.Plant, sum(d.StorageMWh) AS a,
  (SELECT avg(f.output_mwh) FROM fct_summary_daily f JOIN dim_duid x ON x.DUID = f.DUID WHERE x.Plant IS NOT DISTINCT FROM d.Plant) AS b
FROM dim_duid d GROUP BY d.Plant
