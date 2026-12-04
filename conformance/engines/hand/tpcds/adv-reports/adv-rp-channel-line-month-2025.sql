-- 2025 by month: store and catalog revenue; months with a non-blank one.
WITH s AS (SELECT d_moy, sum(ss_ext_sales_price) AS v FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 WHERE d_year = 2025 GROUP BY ALL),
c AS (SELECT d_moy, sum(cs_ext_sales_price) AS v FROM catalog_sales JOIN date_dim ON cs_sold_date_sk = d_date_sk_1 WHERE d_year = 2025 GROUP BY ALL),
m AS (SELECT DISTINCT d_moy FROM date_dim WHERE d_year = 2025)
SELECT m.d_moy, s.v, c.v FROM m LEFT JOIN s USING (d_moy) LEFT JOIN c USING (d_moy)
WHERE coalesce(s.v, c.v) IS NOT NULL ORDER BY m.d_moy
