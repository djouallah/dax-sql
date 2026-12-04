SELECT Target, sum(Target) FROM CityTarget GROUP BY Target HAVING coalesce(sum(Target), 0) > 0
