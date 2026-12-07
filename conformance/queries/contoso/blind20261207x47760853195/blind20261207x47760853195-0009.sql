-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 9)
SELECT Date.Month, AGG(Quantity) AS m1, AGG(Orders) AS m2, AGG("Big Orders") AS m3
FROM model
GROUP BY ALL
