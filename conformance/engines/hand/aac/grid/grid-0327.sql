-- per hourly month: the dim_month row it reaches (none: the blank row, blank days)
SELECT f.month, (SELECT sum(m.days) FROM dim_month m WHERE m.month = f.month) AS v FROM (SELECT DISTINCT month FROM fct_summary_hourly) f
