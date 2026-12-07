-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 25)
SELECT StoreProfile.Format, Product.Product, Product.Color, AGG(Lines) AS m1, AVG(Sales."Unit Price") AS a2, GROUPING(Product.Color) AS subtotal
FROM model
GROUP BY StoreProfile.Format, ROLLUP(Product.Product, Product.Color)
