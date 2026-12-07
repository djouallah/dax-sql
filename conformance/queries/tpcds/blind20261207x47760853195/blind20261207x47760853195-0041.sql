-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 41)
SELECT catalog_page.cp_type, customer_address.ca_state, store.s_state, MAX(store_sales.ss_quantity) AS a1, GROUPING(store.s_state) AS subtotal
FROM model
GROUP BY catalog_page.cp_type, customer_address.ca_state, ROLLUP(store.s_state)
