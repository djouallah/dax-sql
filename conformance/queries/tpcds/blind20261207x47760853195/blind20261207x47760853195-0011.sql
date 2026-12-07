-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 11)
SELECT item.i_brand, ship_mode.sm_type, AGG("Store Revenue YTD") AS m1, AGG("Catalog Sales Same Period LY") AS m2
FROM model
WHERE customer_address.ca_state <> 'CO'
GROUP BY ALL
