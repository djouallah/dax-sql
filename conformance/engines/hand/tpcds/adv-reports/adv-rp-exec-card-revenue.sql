-- Store revenue in 2025; one row unless blank.
SELECT * FROM (SELECT sum(ss_ext_sales_price) AS v FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 WHERE d_year = 2025) WHERE v IS NOT NULL
