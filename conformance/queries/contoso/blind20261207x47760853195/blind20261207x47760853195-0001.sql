-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 1)
SELECT Date.Year, MIN(Returns.ReturnQty) AS a1
FROM model
GROUP BY ALL
