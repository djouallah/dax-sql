-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 62)
SELECT AGG("Sales vs Target") AS m1, AGG(Lines) AS m2
FROM model
