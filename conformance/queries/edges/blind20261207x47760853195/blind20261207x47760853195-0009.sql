-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 9)
SELECT Date."Month Name", AGG(Lines) AS m1, AGG("Total Weight") AS m2
FROM model
GROUP BY ALL
