-- every dim_duid row reaches its region (an unmatched Region goes to the blank row)
SELECT r.Region, sum(d.StorageMWh) AS v FROM dim_duid d LEFT JOIN dim_region r ON r.Region = d.Region GROUP BY r.Region
