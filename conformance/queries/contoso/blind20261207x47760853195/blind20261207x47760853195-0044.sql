-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 44)
SELECT Date.Month, Date.Quarter, AGG("Sales PY") AS m1, AGG(Quantity) AS m2, MAX(Sales.Qty) AS a3
FROM model
GROUP BY ALL
