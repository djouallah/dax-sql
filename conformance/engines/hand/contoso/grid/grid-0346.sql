SELECT City, sum(Target) FROM CityTarget GROUP BY City HAVING sum(Target) IS NOT NULL
