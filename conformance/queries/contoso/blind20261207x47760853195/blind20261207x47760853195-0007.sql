-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 7)
SELECT Category.Category, CityTarget.City, AGG("Best Customer Sales") AS m1, AGG("All Sales") AS m2
FROM model
WHERE Date.Year <> 2024
GROUP BY ALL
