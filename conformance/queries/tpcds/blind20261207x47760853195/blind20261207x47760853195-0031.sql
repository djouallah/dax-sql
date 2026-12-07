-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 31)
SELECT customer_address.ca_state, ship_mode.sm_type, AGG("Store Revenue YTD") AS m1
FROM model
GROUP BY ALL
HAVING m1 >= 0
