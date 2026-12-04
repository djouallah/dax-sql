SELECT Target, sum(Target) FROM CityTarget GROUP BY ROLLUP (Target) ORDER BY GROUPING(Target), Target NULLS FIRST
