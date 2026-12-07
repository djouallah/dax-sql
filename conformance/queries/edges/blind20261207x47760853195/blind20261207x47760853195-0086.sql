-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 86)
SELECT Customer.Segment, AGG(Lines) AS m1, AGG("Margin %") AS m2, AGG("Customers No Blank") AS m3
FROM model
GROUP BY ALL
ORDER BY m1 DESC, Customer.Segment
