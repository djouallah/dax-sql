-- Revenue, net profit and distinct customers by store state.
SELECT s_state, sum(ss_ext_sales_price), sum(ss_net_profit), count(DISTINCT ss_customer_sk)
FROM store_sales JOIN store ON ss_store_sk = s_store_sk
GROUP BY s_state
ORDER BY lower(s_state) NULLS FIRST
