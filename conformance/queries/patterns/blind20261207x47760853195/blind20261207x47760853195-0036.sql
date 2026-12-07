-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 36)
SELECT AGG("Sales Moving Avg 3M") AS m1, AGG("Inventory Last Date") AS m2, MIN(Sales."Net Price") AS a3
FROM model
