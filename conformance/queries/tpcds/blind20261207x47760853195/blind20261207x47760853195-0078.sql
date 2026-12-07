-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 78)
SELECT item.i_brand, ship_mode.sm_type, AGG("Catalog Revenue") AS m1, GROUPING(ship_mode.sm_type) AS subtotal
FROM model
WHERE store.s_state NOT IN ('GA') AND item.i_color = 'almond'
GROUP BY item.i_brand, ROLLUP(ship_mode.sm_type)
