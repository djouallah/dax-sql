-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 12)
SELECT store.s_state, date_dim.d_year, AGG("Catalog Sales Quantity") AS m1, AGG("Catalog Revenue") AS m2, AGG("Catalog Sales YoY") AS m3, GROUPING(date_dim.d_year) AS subtotal
FROM model
WHERE item.i_class IN ('classical', 'pants', 'rock') AND ship_mode.sm_type IN ('TWO DAY', 'EXPRESS', 'REGULAR')
GROUP BY ROLLUP(store.s_state, date_dim.d_year)
