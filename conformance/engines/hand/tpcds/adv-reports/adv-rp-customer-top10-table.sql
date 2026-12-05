-- The top 10 customers by store revenue (ties by key, blank first) and their total: revenue, distinct tickets,
-- net profit. The blank customer key is a customer like any other.
WITH pc AS (SELECT ss_customer_sk, sum(ss_ext_sales_price) AS rev FROM store_sales GROUP BY ALL HAVING sum(ss_ext_sales_price) IS NOT NULL),
top AS (SELECT ss_customer_sk FROM pc ORDER BY rev DESC, ss_customer_sk NULLS FIRST LIMIT 10),
f AS (SELECT * FROM store_sales s WHERE EXISTS (SELECT 1 FROM top WHERE top.ss_customer_sk IS NOT DISTINCT FROM s.ss_customer_sk)),
x AS (SELECT ss_customer_sk, false AS t, sum(ss_ext_sales_price) AS rev, nullif(count(DISTINCT ss_ticket_number) + max(CASE WHEN ss_ticket_number IS NULL THEN 1 ELSE 0 END), 0) AS tk, sum(ss_net_profit) AS np FROM f GROUP BY ALL
  UNION ALL SELECT NULL, true, sum(ss_ext_sales_price), nullif(count(DISTINCT ss_ticket_number) + max(CASE WHEN ss_ticket_number IS NULL THEN 1 ELSE 0 END), 0), sum(ss_net_profit) FROM f)
SELECT * FROM x WHERE coalesce(rev, tk, np) IS NOT NULL ORDER BY t DESC, rev DESC NULLS LAST, ss_customer_sk NULLS FIRST
