-- per fact DUID: the dim_duid rows its fct_summary_daily rows reach, each once
SELECT g.DUID, (SELECT sum(d.StorageMWh) FROM dim_duid d WHERE d.DUID = g.DUID) AS v
FROM (SELECT DISTINCT DUID FROM fct_summary_daily) g
