-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 27)
-- roles: Retail
SELECT StoreProfile.Format, Product.Brand, AGG("Quantity Or Zero") AS m1, MAX(Sales.Quantity) AS a2
FROM model
WHERE Date.Quarter = 'Q2'
GROUP BY ALL
HAVING m1 >= 0
