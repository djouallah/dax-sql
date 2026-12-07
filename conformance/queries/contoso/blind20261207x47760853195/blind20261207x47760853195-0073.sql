-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 73)
SELECT CityTarget.City, AGG(Returned) AS m1, AGG("Products Sold") AS m2
FROM model
GROUP BY ALL
ORDER BY m2 DESC, CityTarget.City FETCH FIRST 5 ROWS WITH TIES
