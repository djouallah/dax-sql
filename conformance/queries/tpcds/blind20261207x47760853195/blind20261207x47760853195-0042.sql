-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 42)
SELECT date_dim.d_qoy, store.s_city, AGG("Archive Source Rows") AS m1, GROUPING(store.s_city) AS subtotal
FROM model
WHERE item.i_color IN ('olive', 'almond', 'khaki')
GROUP BY ROLLUP(date_dim.d_qoy, store.s_city)
