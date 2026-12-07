-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 64)
SELECT item.i_category, customer_address.ca_state, catalog_page.cp_type, AGG("Store Revenue YTD") AS m1
FROM model
GROUP BY item.i_category, ROLLUP(customer_address.ca_state, catalog_page.cp_type)
