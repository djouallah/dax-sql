SELECT r.Region, sum(d.RegCapMW) AS v FROM dim_duid d LEFT JOIN dim_region r ON r.Region = d.Region
WHERE d.longitude IS NOT NULL GROUP BY r.Region
