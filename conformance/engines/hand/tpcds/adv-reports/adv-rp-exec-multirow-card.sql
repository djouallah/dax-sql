-- Store and catalog measures under a Year slicer {2025, 2026}; one row unless every measure is blank.
-- DISTINCTCOUNT counts a blank customer key as a value; the year filter fails on the date ghost member.
WITH s AS (
  SELECT sum(ss_ext_sales_price) AS rev, sum(ss_net_profit) AS np, nullif(count(DISTINCT ss_customer_sk) + max(CASE WHEN ss_customer_sk IS NULL THEN 1 ELSE 0 END), 0) AS dc
  FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 WHERE d_year IN (2025, 2026)),
c AS (
  SELECT sum(cs_ext_sales_price) AS rev, sum(cs_net_profit) AS np
  FROM catalog_sales JOIN date_dim ON cs_sold_date_sk = d_date_sk_1 WHERE d_year IN (2025, 2026))
SELECT s.rev, s.np, s.dc, c.rev, c.np FROM s, c
WHERE coalesce(s.rev, s.np, s.dc, c.rev, c.np) IS NOT NULL
