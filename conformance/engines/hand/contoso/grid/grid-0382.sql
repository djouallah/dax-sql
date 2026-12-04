SELECT Target, sum(Target) FROM CityTarget WHERE City = 'Paris' AND City IN ('London', 'Paris') GROUP BY Target
