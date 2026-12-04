SELECT r.Region, d.StationName, count(*) AS v FROM dim_duid d JOIN dim_region r ON r.Region = d.Region GROUP BY r.Region, d.StationName
