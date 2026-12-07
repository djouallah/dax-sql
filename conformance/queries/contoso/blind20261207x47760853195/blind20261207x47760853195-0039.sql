-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 39)
SELECT MAX(Sales.Qty) AS a1, AGG("Sales PY") AS m2, AGG(Orders) AS m3
FROM model
WHERE Date.Year >= 2024 AND Date.Quarter = 4
