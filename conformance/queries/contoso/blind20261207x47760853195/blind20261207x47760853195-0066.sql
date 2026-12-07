-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 66)
SELECT Date.Year, AGG(Returned) AS m1
FROM model
WHERE Customer.City NOT IN ('Paris')
GROUP BY ROLLUP(Date.Year)
