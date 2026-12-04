-- per date: Storage MWh of the DUIDs curtailed that day, each DUID once
SELECT c.date, sum(d.StorageMWh) AS v
FROM (SELECT DISTINCT date, DUID FROM fct_curtailment) c JOIN dim_duid d ON d.DUID = c.DUID
GROUP BY c.date
