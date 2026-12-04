-- the units the day's rows reach, each once
SELECT s.date, (SELECT sum(d.StorageMWh) FROM dim_duid d WHERE d.DUID IN (SELECT s2.DUID FROM fct_summary_daily s2 WHERE s2.date IS NOT DISTINCT FROM s.date)) AS v
FROM fct_summary_daily s GROUP BY s.date
