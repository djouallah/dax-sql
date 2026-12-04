-- dim_region filters dim_duid (both directions)
SELECT Region, sum(RegCapMW) FROM dim_duid GROUP BY ALL HAVING sum(RegCapMW) IS NOT NULL
