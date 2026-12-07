-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 65)
-- roles: RedOnly
SELECT Date.Quarter, Product.Color, AGG("Sales YTD") AS m1, AGG("Target Total") AS m2
FROM model
WHERE CityTarget.City IS NULL
GROUP BY Date.Quarter, ROLLUP(Product.Color)
