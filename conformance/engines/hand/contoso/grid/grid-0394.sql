SELECT City, sum(Target) FROM CityTarget WHERE coalesce(Target, 0) BETWEEN 1000 AND 2000 GROUP BY City
