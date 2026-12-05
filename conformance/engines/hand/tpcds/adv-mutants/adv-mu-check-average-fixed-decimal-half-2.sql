-- sales whose store key finds no store row are the ghost member: a group with a blank key
WITH a AS (SELECT st.s_store_sk, CAST(SUM(ss_ext_sales_price) * 10000 AS HUGEINT) AS s, NULLIF(COUNT(ss_ext_sales_price), 0) AS n
           FROM store_sales ss LEFT JOIN store st ON st.s_store_sk = ss.ss_store_sk GROUP BY ALL)
SELECT s_store_sk, sign(s) * ((2 * abs(s) + n) // (2 * n)) / 10000 AS av, av * 10000 FROM a ORDER BY s_store_sk NULLS FIRST
