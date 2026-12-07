-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 91)
SELECT Date.Quarter, AGG("Product Count") AS m1, MIN(Sales.Qty) AS a2
FROM model
WHERE Category.Category = 'Clothing'
GROUP BY ALL
ORDER BY m1 DESC, Date.Quarter FETCH FIRST 1 ROWS WITH TIES
