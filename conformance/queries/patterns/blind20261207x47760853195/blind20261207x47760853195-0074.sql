-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 74)
SELECT Subcategory.Subcategory, AGG("Visual Level Label") AS m1
FROM model
GROUP BY ALL
