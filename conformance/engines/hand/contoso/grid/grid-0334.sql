SELECT Target, sum(Target) FROM CityTarget GROUP BY Target HAVING sum(Target) IS NOT NULL
