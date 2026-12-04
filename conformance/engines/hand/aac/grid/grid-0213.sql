-- State <> 'Queensland': the blank row's State is blank, so it passes
SELECT r.Region, count(*) AS v FROM dim_duid d LEFT JOIN dim_region r ON r.Region = d.Region
WHERE coalesce(r.State, '') <> 'Queensland' GROUP BY r.Region
