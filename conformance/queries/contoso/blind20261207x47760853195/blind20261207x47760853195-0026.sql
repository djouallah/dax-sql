-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 26)
SELECT Customer.City, AGG("Share of Category") AS m1, AGG("Sales by Ship Date") AS m2
FROM model
WHERE Date.Quarter NOT IN (4)
GROUP BY ALL
