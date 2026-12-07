-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 30)
SELECT item.i_color, AGG("Store Revenue YoY") AS m1, GROUPING(item.i_color) AS subtotal
FROM model
GROUP BY ROLLUP(item.i_color)
HAVING m1 <> 0
ORDER BY m1 DESC, item.i_color FETCH FIRST 5 ROWS WITH TIES
