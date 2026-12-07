-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 73)
SELECT Target.Brand, Customer.Segment, Date."Month Name", AGG(Margin) AS m1, COUNT(DISTINCT Target.Target) AS a2
FROM model
GROUP BY ALL
ORDER BY a2 DESC, Target.Brand, Customer.Segment, Date."Month Name"
