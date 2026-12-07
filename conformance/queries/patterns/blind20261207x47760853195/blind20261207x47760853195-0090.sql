-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 90)
-- roles: France
SELECT Product.Brand, Subcategory.Subcategory, AGG("Segment Customer Count Fixed") AS m1, MAX(Inventory."On Hand") AS a2, GROUPING(Subcategory.Subcategory) AS subtotal
FROM model
GROUP BY Product.Brand, ROLLUP(Subcategory.Subcategory)
