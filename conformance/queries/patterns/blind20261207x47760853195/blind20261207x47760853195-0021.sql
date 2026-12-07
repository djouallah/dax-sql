-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 21)
-- roles: Bikes
SELECT Category.Category, AGG("Sales Delivered via Treatas") AS m1, AGG("Cumulative Sales Delivered") AS m2, AGG("Inventory Opening Quarter") AS m3
FROM model
WHERE Employee.Title <> 'VP Online' AND Customer.Gender IS NULL
GROUP BY ALL
