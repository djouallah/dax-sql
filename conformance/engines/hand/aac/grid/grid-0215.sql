SELECT r.Region, d.Classification, count(*) AS v FROM dim_duid d LEFT JOIN dim_region r ON r.Region = d.Region
GROUP BY r.Region, d.Classification
