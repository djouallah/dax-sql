-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 10)
SELECT ship_mode.sm_type, AGG("Store Revenue YoY") AS m1
FROM model
WHERE item.i_category <> 'Electronics'
GROUP BY ALL
ORDER BY m1 DESC, ship_mode.sm_type FETCH FIRST 3 ROWS WITH TIES
