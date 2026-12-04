-- 2025: top 3 brands by revenue (ties by brand name) and the rest as Others.
WITH b AS (
  SELECT i_brand, sum(ss_ext_sales_price) AS rev
  FROM store_sales JOIN item ON ss_item_sk = i_item_sk JOIN date_dim ON ss_sold_date_sk = d_date_sk_1
  WHERE d_year = 2025 GROUP BY i_brand),
r AS (SELECT i_brand, rev, row_number() OVER (ORDER BY coalesce(rev, 0) DESC, lower(i_brand) NULLS FIRST) AS rk FROM b),
l AS (SELECT CASE WHEN rk <= 3 THEN i_brand ELSE 'Others' END AS lbl, CASE WHEN rk <= 3 THEN rk ELSE 4 END AS ord, rev, rk FROM r)
SELECT lbl, ord, sum(rev), count(rk) FROM l GROUP BY lbl, ord
ORDER BY ord, lower(lbl)
