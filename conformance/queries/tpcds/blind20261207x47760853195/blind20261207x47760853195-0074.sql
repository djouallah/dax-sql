-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 74)
SELECT customer_address.ca_state, AGG("Store Revenue YoY") AS m1
FROM model
WHERE item.i_category = 'Shoes'
GROUP BY ALL
