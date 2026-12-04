SELECT City, sum(Target) FROM CityTarget WHERE City = 'Paris' OR coalesce(Target, 0) >= 2000 GROUP BY City
