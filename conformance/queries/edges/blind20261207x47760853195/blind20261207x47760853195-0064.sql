-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 64)
SELECT StoreProfile.Manager, AGG("Share In Scope") AS m1, AGG("Target Amount") AS m2, AVG(Sales.Discount) AS a3
FROM model
GROUP BY ALL
