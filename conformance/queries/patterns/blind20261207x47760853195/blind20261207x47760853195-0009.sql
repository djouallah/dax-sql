-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 9)
SELECT Date."Fiscal Year", AGG("Cumulative Sales Window") AS m1, AGG("Sales Fiscal YTD") AS m2
FROM model
GROUP BY ALL
