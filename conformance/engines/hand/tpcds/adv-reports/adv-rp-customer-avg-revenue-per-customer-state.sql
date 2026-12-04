-- Years 2025 and 2026, by customer address state: the average over customers of each one's store
-- revenue (a fixed decimal: 4 places), and the distinct customers; sorted by the average descending.
WITH pc AS (SELECT ca_state, ss_customer_sk, sum(ss_ext_sales_price) AS rev FROM store_sales
  JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 JOIN customer_address ON ss_addr_sk = ca_address_sk
  WHERE d_year IN (2025, 2026) GROUP BY ALL),
x AS (SELECT ca_state, round(avg(rev), 4) AS a, nullif(count(DISTINCT ss_customer_sk), 0) AS n FROM pc GROUP BY ALL)
SELECT * FROM x WHERE coalesce(a, n) IS NOT NULL ORDER BY a DESC NULLS LAST, lower(ca_state) NULLS FIRST
