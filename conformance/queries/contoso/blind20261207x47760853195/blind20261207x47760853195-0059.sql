-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 59)
SELECT Customer.Customer, CityTarget.City, Category.Category, AGG("Big Orders") AS m1, AGG("Line Value") AS m2
FROM model
WHERE Date.Month IN (1, 2, 12) AND (Date.Month = 5 OR Date.Quarter NOT IN (2))
GROUP BY ALL
