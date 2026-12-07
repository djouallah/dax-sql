-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 96)
SELECT AGG("Budget Allocated by Day") AS m1, AGG("Product Sales Rank Skip") AS m2, AGG("Sales Delivered via Relationship") AS m3
FROM model
