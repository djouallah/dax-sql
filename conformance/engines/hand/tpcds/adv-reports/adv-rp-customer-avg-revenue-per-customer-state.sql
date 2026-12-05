-- Years 2025 and 2026, by customer address state: the average over customers of each one's store
-- revenue (a fixed decimal: 4 places), and the distinct customers (the blank customer key counts as one);
-- sorted by the average descending. Store rows whose address key finds no address row are in the
-- blank-state group (the ghost member).
WITH pc AS (SELECT ca_state, ss_customer_sk, sum(ss_ext_sales_price) AS rev FROM store_sales
  JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 LEFT JOIN customer_address ON ss_addr_sk = ca_address_sk
  WHERE d_year IN (2025, 2026) GROUP BY ALL),
x AS (SELECT ca_state, round(avg(rev), 4) AS a, nullif(count(DISTINCT ss_customer_sk) + max(CASE WHEN ss_customer_sk IS NULL THEN 1 ELSE 0 END), 0) AS n FROM pc GROUP BY ALL)
SELECT * FROM x WHERE coalesce(a, n) IS NOT NULL ORDER BY a DESC NULLS LAST, lower(ca_state) NULLS FIRST
