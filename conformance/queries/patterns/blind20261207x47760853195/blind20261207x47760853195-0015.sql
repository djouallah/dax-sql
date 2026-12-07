-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 15)
SELECT Date.Quarter, Product.Color, Date.Year, AGG("Sales Delivered via Relationship") AS m1, AGG("Customers To Date") AS m2, AGG("ABC Product Class") AS m3
FROM model
GROUP BY ALL
