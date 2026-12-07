-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 72)
-- roles: Bikes
SELECT AGG("Sales via Account Iteration") AS m1, AGG("Sales PM DateAdd") AS m2
FROM model
