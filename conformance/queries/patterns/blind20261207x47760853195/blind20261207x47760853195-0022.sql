-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 22)
SELECT Account."Account Type", AGG("Orders Active In Period") AS m1, AGG("Total Quantity") AS m2, AGG("Context Pct Of Selected") AS m3
FROM model
GROUP BY ALL
