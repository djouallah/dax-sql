-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 86)
SELECT Customer.Country, AGG("Cumulative Sales Window") AS m1, AGG("Segment Customer Count") AS m2, AGG("Customer Distinct Products") AS m3
FROM model
GROUP BY ALL
ORDER BY m1 DESC, Customer.Country
