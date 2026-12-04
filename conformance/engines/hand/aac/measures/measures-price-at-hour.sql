SELECT REGIONID, hour, round(sum(price * intervals)::DOUBLE / nullif(sum(intervals), 0), 4) AS v
FROM fct_region_hourly GROUP BY ALL HAVING v IS NOT NULL
