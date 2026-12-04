SELECT City, sum(Target) FROM CityTarget GROUP BY City HAVING coalesce(sum(Target), 0) > 0
