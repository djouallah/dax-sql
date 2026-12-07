-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 36)
SELECT Date.Month, AGG("Red Sales") AS m1
FROM model
WHERE Category.Category = 'Bikes'
GROUP BY ALL
