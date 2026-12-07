-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 87)
SELECT customer_address.ca_state, ship_mode.sm_type, AGG("Catalog Net Profit") AS m1
FROM model
WHERE customer_demographics.cd_marital_status <> 'M'
GROUP BY ALL
