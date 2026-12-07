-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 40)
SELECT Category.Category, AGG("Sales Amount") AS m1, AGG("Red Sales") AS m2, MIN(CityTarget.Target) AS a3
FROM model
GROUP BY ALL
ORDER BY m2 DESC, Category.Category FETCH FIRST 4 ROWS WITH TIES
