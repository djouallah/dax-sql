-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 1)
SELECT Date."Fiscal Year", Account."Account Type", Customer.Gender, AGG("Context Pct Of Parent") AS m1, AGG("Sales USD Delivered Relationship") AS m2, AGG("Visual Metric Value") AS m3
FROM model
WHERE Category.Category = 'Clothing'
GROUP BY ALL
