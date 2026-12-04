-- [Latest update] ignores every filter: the same for each region and dim_region's blank row
WITH v AS (SELECT max(cutoff) AS v FROM fct_summary),
r AS (SELECT Region FROM dim_region UNION ALL SELECT NULL)
SELECT r.Region, v.v FROM r, v WHERE v.v IS NOT NULL
