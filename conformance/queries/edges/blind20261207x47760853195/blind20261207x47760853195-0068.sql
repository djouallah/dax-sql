-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 68)
SELECT Region.Region, Product.Color, Date."Month Name", AGG("Avg Per Customer") AS m1, MAX(Sales.Quantity) AS a2
FROM model
WHERE Date.Year <> 2024
GROUP BY ALL
HAVING a2 <> 0
