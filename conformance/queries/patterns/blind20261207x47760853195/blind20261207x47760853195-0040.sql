-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 40)
SELECT Subcategory.Subcategory, Product.Color, AGG(Orders) AS m1, GROUPING(Product.Color) AS subtotal
FROM model
GROUP BY Subcategory.Subcategory, ROLLUP(Product.Color)
ORDER BY m1 DESC, Subcategory.Subcategory, Product.Color FETCH FIRST 1 ROWS WITH TIES
