-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 28)
SELECT Target.Brand, AGG("Sales PY") AS m1, SUM(Sales.Discount) AS a2, AGG("Quantity Or Zero") AS m3
FROM model
WHERE Date."Month Name" IN ('June', 'March', 'October')
GROUP BY ALL
