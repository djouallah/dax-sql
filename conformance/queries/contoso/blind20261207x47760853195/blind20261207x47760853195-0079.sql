-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 79)
SELECT Product.Color, Category.Category, Date.Year, AGG(Returned) AS m1, COUNT(DISTINCT Returns.ReturnQty) AS a2
FROM model
WHERE Product.Name <> 'Mountain Bike'
GROUP BY ALL
ORDER BY a2 DESC, Product.Color, Category.Category, Date.Year FETCH FIRST 1 ROWS WITH TIES
