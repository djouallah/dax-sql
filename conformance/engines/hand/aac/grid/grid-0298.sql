-- per State of the units with hourly rows: their output, and the storage of those units, each once
SELECT s.State, s.a,
  (SELECT sum(d.StorageMWh) FROM dim_duid d WHERE d.State IS NOT DISTINCT FROM s.State AND d.DUID IN (SELECT DUID FROM fct_summary_hourly)) AS b
FROM (SELECT d.State, sum(f.mwh) AS a FROM dim_duid d JOIN fct_summary_hourly f ON f.DUID = d.DUID GROUP BY d.State) s
