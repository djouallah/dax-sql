-- no filter on fct_region's columns nor dim_time: false, not blank, so every dim_region row and its blank row
SELECT Region, false FROM (SELECT Region FROM dim_region UNION ALL SELECT NULL)
