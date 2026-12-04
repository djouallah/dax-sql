-- each curtailment DUID: its unit's storage, once
SELECT f.DUID, (SELECT sum(d.StorageMWh) FROM dim_duid d WHERE d.DUID = f.DUID) AS v
FROM (SELECT DISTINCT DUID FROM fct_curtailment) f
