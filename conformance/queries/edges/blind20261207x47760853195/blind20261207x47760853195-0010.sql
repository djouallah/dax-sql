-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 10)
SELECT Customer.Segment, AGG(Margin) AS m1, AGG(Customers) AS m2
FROM model
WHERE Target.Brand NOT IN ('Fabrikam')
GROUP BY ALL
