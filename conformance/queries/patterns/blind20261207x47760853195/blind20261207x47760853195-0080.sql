-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 80)
SELECT Product.Color, AGG("Visual Moving Avg 3M") AS m1, AGG("Sales USD Delivered Relationship") AS m2, AGG("Segment Product Count") AS m3
FROM model
GROUP BY ALL
