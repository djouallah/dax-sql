-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 25)
SELECT Currency.Currency, Product.Color, Subcategory.Subcategory, AGG("Cumulative Sales Window") AS m1, AVG(Sales."Net Price") AS a2, GROUPING(Subcategory.Subcategory) AS subtotal
FROM model
GROUP BY Currency.Currency, ROLLUP(Product.Color, Subcategory.Subcategory)
