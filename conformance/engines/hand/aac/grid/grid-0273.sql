-- registered MW of the units with rows at that hour, each unit once
SELECT h.hour, (SELECT sum(d.RegCapMW) FROM dim_duid d WHERE d.DUID IN (SELECT f.DUID FROM fct_summary_hourly f WHERE f.hour = h.hour)) AS v
FROM (SELECT DISTINCT hour FROM fct_summary_hourly) h
