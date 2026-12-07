-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 83)
SELECT AGG("Context Pct Of Selected") AS m1, AGG("Inventory Last Per Product") AS m2
FROM model
WHERE (Account."Account Type" = 'Single' OR Date.Month IN (11, 7, 10))
