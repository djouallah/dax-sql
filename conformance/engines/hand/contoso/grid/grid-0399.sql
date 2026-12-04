SELECT Target, sum(Target) AS v FROM CityTarget WHERE City <> 'Paris' GROUP BY Target
