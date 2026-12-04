SELECT r.Region, sum(d.StorageMWh) AS v FROM dim_duid d JOIN dim_region r ON r.Region = d.Region
WHERE r.Region <> 'WA1' GROUP BY r.Region
