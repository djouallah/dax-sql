-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 88)
SELECT AGG("Budget Amount") AS m1, AGG("Inventory Last Date") AS m2, AGG("Orders Active In Period") AS m3
FROM model
