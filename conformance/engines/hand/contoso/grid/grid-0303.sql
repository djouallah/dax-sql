SELECT Target, sum(Target) AS v FROM CityTarget GROUP BY Target ORDER BY v DESC NULLS LAST, Target
