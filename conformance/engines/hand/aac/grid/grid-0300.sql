SELECT f.DUID, (SELECT sum(d.StorageMWh) FROM dim_duid d WHERE d.DUID = f.DUID) AS v
FROM (SELECT DISTINCT DUID FROM fct_summary_hourly) f WHERE f.DUID IN (SELECT DUID FROM dim_duid)
