-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 92)
SELECT Customer.Segment, AGG("Sales YTD") AS m1, AGG("Sales PY") AS m2, AVG(Target.Target) AS a3
FROM model
WHERE Region.Region = 'Africa'
GROUP BY ALL
