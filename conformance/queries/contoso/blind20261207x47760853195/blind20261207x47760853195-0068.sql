-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 68)
SELECT AGG("Sales by Ship Date") AS m1, AGG("Sales YTD") AS m2
FROM model
WHERE Date.Month <> 4 AND CityTarget.City = 'Paris'
