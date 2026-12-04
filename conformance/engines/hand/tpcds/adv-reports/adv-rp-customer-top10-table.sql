-- The top 10 customers by store revenue (ties by key) and their total: revenue, distinct tickets, net profit.
WITH pc AS (SELECT ss_customer_sk, sum(ss_ext_sales_price) AS rev FROM store_sales GROUP BY ALL HAVING sum(ss_ext_sales_price) IS NOT NULL),
top AS (SELECT ss_customer_sk FROM pc ORDER BY rev DESC, ss_customer_sk LIMIT 10),
f AS (SELECT * FROM store_sales WHERE ss_customer_sk IN (SELECT ss_customer_sk FROM top)),
x AS (SELECT ss_customer_sk, false AS t, sum(ss_ext_sales_price) AS rev, nullif(count(DISTINCT ss_ticket_number), 0) AS tk, sum(ss_net_profit) AS np FROM f GROUP BY ALL
  UNION ALL SELECT NULL, true, sum(ss_ext_sales_price), nullif(count(DISTINCT ss_ticket_number), 0), sum(ss_net_profit) FROM f)
SELECT * FROM x WHERE coalesce(rev, tk, np) IS NOT NULL ORDER BY t DESC, rev DESC NULLS LAST, ss_customer_sk
