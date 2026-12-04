WITH v AS (SELECT max(date) AS v FROM fct_summary_daily),
r AS (SELECT Region FROM dim_region UNION ALL SELECT NULL)
SELECT r.Region, v.v FROM r, v WHERE v.v IS NOT NULL
