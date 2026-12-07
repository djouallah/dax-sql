-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 34)
SELECT Target.Brand, AGG("Total Quantity") AS m1
FROM model
GROUP BY ALL
ORDER BY m1 DESC, Target.Brand FETCH FIRST 4 ROWS WITH TIES
