SELECT City, sum(Target) FROM CityTarget WHERE Target = 2000 AND City = 'Rome' GROUP BY City
