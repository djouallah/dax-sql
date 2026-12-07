-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 76)
SELECT ship_mode.sm_type, item.i_category, customer_address.ca_state, AGG("Store Revenue Same Period LY") AS m1, AGG("Store Revenue YTD") AS m2
FROM model
WHERE catalog_page.cp_type <> 'monthly' AND item.i_category NOT IN ('Books')
GROUP BY ALL
