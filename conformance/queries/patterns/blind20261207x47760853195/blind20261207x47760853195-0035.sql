-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 35)
SELECT Category.Category, Employee.Title, AGG("Segment Product Count") AS m1, GROUPING(Category.Category) AS subtotal
FROM model
GROUP BY ROLLUP(Category.Category, Employee.Title)
