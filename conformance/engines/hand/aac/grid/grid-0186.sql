SELECT r.Region, count(*) AS v FROM dim_duid d JOIN dim_region r ON r.Region = d.Region
WHERE r.State IN ('Western Australia', 'South Australia') GROUP BY r.Region
