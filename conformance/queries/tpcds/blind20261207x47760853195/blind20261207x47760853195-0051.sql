-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 51)
SELECT item.i_brand, date_dim.d_year, customer_address.ca_state, AGG("Store Net Profit") AS m1, AGG("Archive Source Rows") AS m2, MIN(store_sales.ss_net_profit) AS a3
FROM model
GROUP BY ALL
