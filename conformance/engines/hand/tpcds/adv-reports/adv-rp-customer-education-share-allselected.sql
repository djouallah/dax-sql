-- Single (S) customers' demographics in 2024 by education: store revenue and its share of the
-- revenue under both slicers.
WITH f AS (SELECT cd_education_status AS e, ss_ext_sales_price AS v FROM store_sales
  JOIN customer_demographics ON ss_cdemo_sk = cd_demo_sk JOIN date_dim ON ss_sold_date_sk = d_date_sk_1
  WHERE cd_marital_status = 'S' AND d_year = 2024),
tot AS (SELECT sum(v) AS v FROM f),
x AS (SELECT e, sum(v) AS rev FROM f GROUP BY ALL)
SELECT x.e, x.rev, x.rev / nullif(tot.v, 0) FROM x, tot WHERE x.rev IS NOT NULL
ORDER BY x.rev DESC, lower(x.e) NULLS FIRST
