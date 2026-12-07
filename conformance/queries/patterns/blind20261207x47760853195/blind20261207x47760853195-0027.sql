-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 27)
-- roles: France
SELECT Currency.Currency, Product.Brand, AGG("Customer Sales Rank Skip") AS m1, MAX(Sales.Quantity) AS a2
FROM model
WHERE Date.Month = 3
GROUP BY ALL
HAVING m1 >= 0
