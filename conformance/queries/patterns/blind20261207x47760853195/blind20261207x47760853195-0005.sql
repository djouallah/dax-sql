-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 5)
SELECT Product.Brand, SUM(Sales."Net Price") AS a1, AGG("Sales Delivered via Relationship") AS m2
FROM model
WHERE (Subcategory.Subcategory = 'Helmets' OR Employee.Title = 'CEO')
GROUP BY ALL
