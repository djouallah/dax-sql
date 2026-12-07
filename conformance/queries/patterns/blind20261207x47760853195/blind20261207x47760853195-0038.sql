-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 38)
SELECT Date.Quarter, AGG("Sales Fiscal YTD") AS m1, AGG("Customer First Purchase") AS m2, AGG("Visual Level Label") AS m3
FROM model
GROUP BY ALL
ORDER BY m1 DESC, Date.Quarter
