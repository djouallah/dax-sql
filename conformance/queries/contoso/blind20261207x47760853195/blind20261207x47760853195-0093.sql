-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 93)
SELECT Date.Quarter, CityTarget.City, Product.Name, AGG("Sales PY") AS m1, AGG("Sales by Ship Date") AS m2, AGG("Best Customer Sales") AS m3
FROM model
WHERE (Date.Quarter = 4 OR Date.Year NOT IN (2023)) AND Date.Quarter <> 2
GROUP BY ALL
