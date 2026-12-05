-- Category x year: store and catalog revenue, rows where either is non-blank.
WITH s AS (SELECT i.i_category, d.d_year, sum(ss.ss_ext_sales_price) AS s
  FROM store_sales ss LEFT JOIN item i ON ss.ss_item_sk = i.i_item_sk LEFT JOIN date_dim d ON ss.ss_sold_date_sk = d.d_date_sk_1 GROUP BY ALL),
c AS (SELECT i.i_category, d.d_year, sum(cs.cs_ext_sales_price) AS c
  FROM catalog_sales cs LEFT JOIN item i ON cs.cs_item_sk = i.i_item_sk LEFT JOIN date_dim d ON cs.cs_sold_date_sk = d.d_date_sk_1 GROUP BY ALL)
SELECT coalesce(s.i_category, c.i_category) AS cat, coalesce(s.d_year, c.d_year) AS yr, s.s, c.c
FROM s FULL JOIN c ON s.i_category IS NOT DISTINCT FROM c.i_category AND s.d_year IS NOT DISTINCT FROM c.d_year
WHERE s.s IS NOT NULL OR c.c IS NOT NULL
ORDER BY cat NULLS FIRST, yr NULLS FIRST
