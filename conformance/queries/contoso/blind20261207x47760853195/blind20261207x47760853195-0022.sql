-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 22)
SELECT Date.Quarter, AGG("All Sales") AS m1
FROM model
WHERE Customer.City NOT IN ('Berlin')
GROUP BY ALL
