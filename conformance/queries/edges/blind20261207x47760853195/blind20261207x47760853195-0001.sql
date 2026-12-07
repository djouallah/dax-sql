-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 1)
SELECT Date."Month Name", Country.Country, Customer.City, AGG("Share In Scope") AS m1, AGG("Sales YoY %") AS m2, AGG("Avg Per Customer") AS m3
FROM model
WHERE Target.Brand = 'Ghost'
GROUP BY ALL
