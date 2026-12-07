-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 71)
SELECT date_dim.d_qoy, AGG("Store Revenue Same Period LY") AS m1
FROM model
WHERE store.s_state IS NULL AND item.i_category IN ('Books', 'Sports', 'Home')
GROUP BY ALL
