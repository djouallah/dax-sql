-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 45)
SELECT Subcategory.Subcategory, AGG("Context Pct Of Parent") AS m1, AGG("Customers New Sales") AS m2
FROM model
GROUP BY ALL
