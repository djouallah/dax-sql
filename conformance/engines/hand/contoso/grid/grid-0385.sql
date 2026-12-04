SELECT Target, sum(Target) FROM CityTarget WHERE coalesce(Target, 0) < 5000 GROUP BY Target
