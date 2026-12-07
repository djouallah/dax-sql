-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 3)
SELECT AGG("Customers Returning") AS m1, AGG("Segment Customer Count") AS m2
FROM model
WHERE Product.Color IN ('Yellow', 'Red', 'Black') AND Subcategory.Subcategory NOT IN ('Gloves')
