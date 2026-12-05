-- 2025: the 3 managers with the most net profit (ties by name), their profit and revenue. Fact rows whose
-- store key finds no store row form the store ghost member (blank manager); the year filter fails on the
-- date ghost member.
WITH m AS (
  SELECT s_manager, sum(ss_net_profit) AS np, sum(ss_ext_sales_price) AS rev
  FROM store_sales LEFT JOIN store ON ss_store_sk = s_store_sk JOIN date_dim ON ss_sold_date_sk = d_date_sk_1
  WHERE d_year = 2025 GROUP BY s_manager),
t AS (SELECT s_manager FROM m ORDER BY np DESC NULLS LAST, lower(s_manager) NULLS FIRST LIMIT 3)
SELECT s_manager, np, rev FROM m WHERE s_manager IN (SELECT s_manager FROM t) OR (s_manager IS NULL AND EXISTS (SELECT 1 FROM t WHERE s_manager IS NULL))
ORDER BY np DESC NULLS LAST, lower(s_manager) NULLS FIRST
