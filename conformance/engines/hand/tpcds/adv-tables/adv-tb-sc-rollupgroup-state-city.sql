-- Store revenue per (state, city) and a grand total.
WITH b AS (SELECT s.s_state, s.s_city, ss.ss_ext_sales_price AS v FROM store_sales ss LEFT JOIN store s ON ss.ss_store_sk = s.s_store_sk),
o AS (
  SELECT s_state, s_city, false AS t, sum(v) AS r FROM b GROUP BY s_state, s_city
  UNION ALL SELECT NULL, NULL, true, sum(v) FROM b)
SELECT * FROM o WHERE r IS NOT NULL
ORDER BY t, s_state NULLS FIRST, s_city NULLS FIRST
