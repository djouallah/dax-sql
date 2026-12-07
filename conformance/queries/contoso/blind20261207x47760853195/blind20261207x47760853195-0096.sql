-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 96)
SELECT Date.Quarter, Date.Month, AGG("Sales YTD") AS m1, AGG(Quantity) AS m2
FROM model
WHERE CityTarget.City IS NULL AND Customer.City IS NULL
GROUP BY ALL
