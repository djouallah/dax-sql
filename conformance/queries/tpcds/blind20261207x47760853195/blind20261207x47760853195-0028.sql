-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 28)
SELECT ship_mode.sm_type, store.s_state, SUM(store_sales.ss_net_profit) AS a1, AGG("Store Profit % by Item Category") AS m2, AGG("Store Distinct Customers") AS m3
FROM model
GROUP BY ALL
