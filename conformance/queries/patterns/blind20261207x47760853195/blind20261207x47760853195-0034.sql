-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 34)
SELECT Category.Category, AGG("ABC Product Cumulative %") AS m1
FROM model
GROUP BY ALL
ORDER BY m1 DESC, Category.Category FETCH FIRST 4 ROWS WITH TIES
