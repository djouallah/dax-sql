-- Revenue, net profit and distinct customers by store state. Fact rows whose store key finds no store
-- row form the ghost member (blank state). DISTINCTCOUNT counts a blank customer key as a value.
SELECT s_state, sum(ss_ext_sales_price), sum(ss_net_profit),
       count(DISTINCT ss_customer_sk) + max(CASE WHEN ss_customer_sk IS NULL THEN 1 ELSE 0 END)
FROM store_sales LEFT JOIN store ON ss_store_sk = s_store_sk
GROUP BY s_state
ORDER BY lower(s_state) NULLS FIRST
