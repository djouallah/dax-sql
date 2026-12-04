SELECT Target, sum(Target) FROM CityTarget WHERE coalesce(Target, 0) BETWEEN 1000 AND 5000 GROUP BY Target
