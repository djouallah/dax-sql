-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 24)
SELECT Product.Color, MAX(Sales.Discount) AS a1, AGG("Sales vs Target") AS m2, AGG("Sales YoY %") AS m3
FROM model
WHERE Country.Country = 'United States' AND Date.Year >= 2024
GROUP BY ALL
