-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 30)
SELECT Employee.Title, AGG("Sales Amount") AS m1, AGG("Sales Fiscal YTD") AS m2, AGG("Sales without Account Bridge") AS m3
FROM model
GROUP BY ALL
