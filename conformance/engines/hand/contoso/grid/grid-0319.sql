SELECT City, sum(Target) AS v FROM CityTarget GROUP BY City ORDER BY City NULLS FIRST
