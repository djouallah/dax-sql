-- note: column aggregates over the store fact by state
SELECT store.s_state, SUM(store_sales.ss_quantity) AS qty, COUNT(DISTINCT store_sales.ss_customer_sk) AS customers, AVG(store_sales.ss_list_price) AS list_price FROM model GROUP BY ALL
