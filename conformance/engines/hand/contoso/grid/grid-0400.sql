SELECT Target, sum(Target) AS v FROM CityTarget WHERE NOT (City = 'Rome') AND Target >= 2000 GROUP BY Target
