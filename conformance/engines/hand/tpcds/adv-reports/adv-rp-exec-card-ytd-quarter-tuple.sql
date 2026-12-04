-- Store revenue YTD under (2025, Q3): from January 1 of the last selected date's year to that date.
WITH sel AS (SELECT d_date FROM date_dim WHERE d_year = 2025 AND d_qoy = 3),
m AS (SELECT max(d_date) AS hi FROM sel)
SELECT * FROM (SELECT sum(ss_ext_sales_price) AS v FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1, m
  WHERE d_date BETWEEN date_trunc('year', m.hi) AND m.hi) WHERE v IS NOT NULL
