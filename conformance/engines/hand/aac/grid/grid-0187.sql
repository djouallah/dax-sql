SELECT r.Region, count(*) AS v FROM dim_duid d JOIN dim_region r ON r.Region = d.Region
WHERE d.FuelSourceDescriptor = 'Rooftop solar' GROUP BY r.Region
