-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 31)
SELECT Employee.Title, AGG("Exchange Rate") AS m1, AGG(Snapshots) AS m2, AGG("Sales YoY % DateAdd") AS m3
FROM model
GROUP BY ALL
