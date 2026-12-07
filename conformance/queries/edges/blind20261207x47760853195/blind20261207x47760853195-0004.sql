-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 4)
SELECT AGG("Target Amount") AS m1, AGG("Quantity Or Zero") AS m2
FROM model
WHERE Date."Month Name" = 'November'
