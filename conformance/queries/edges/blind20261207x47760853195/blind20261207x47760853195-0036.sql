-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 36)
SELECT AGG("Sales YTD") AS m1, AGG("Sales vs Target") AS m2, MIN(Sales."Unit Price") AS a3
FROM model
