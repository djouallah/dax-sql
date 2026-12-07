-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 57)
SELECT Subcategory.Subcategory, AGG("Visual Category Rank") AS m1
FROM model
GROUP BY ALL
ORDER BY m1 DESC, Subcategory.Subcategory
