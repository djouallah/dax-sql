-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 100)
SELECT Customer.Segment, AGG(Lines) AS m1, AGG("Total Weight") AS m2
FROM model
GROUP BY ALL
