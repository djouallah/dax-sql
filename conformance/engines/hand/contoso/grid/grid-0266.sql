SELECT Target, sum(Target) * 2 AS a, sum(Target) + 1 AS b, coalesce(sum(Target), 0) AS c FROM CityTarget GROUP BY Target
