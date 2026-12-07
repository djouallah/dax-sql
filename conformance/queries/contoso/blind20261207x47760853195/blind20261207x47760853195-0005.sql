-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 5)
SELECT Date.Quarter, CityTarget.City, AGG("Products Sold") AS m1, AGG("Sales PY") AS m2, AVG(CityTarget.Target) AS a3
FROM model
WHERE Category.Category IN ('Bikes', 'Clothing') AND Category.Category = 'Bikes'
GROUP BY ALL
