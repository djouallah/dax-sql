WITH a AS (SELECT ss_store_sk, CAST(SUM(ss_ext_sales_price) * 10000 AS HUGEINT) AS s, NULLIF(COUNT(ss_ext_sales_price), 0) AS n FROM store_sales GROUP BY ALL),
     r AS (SELECT ss_store_sk, sign(s) * ((2 * abs(s) + n) // (2 * n)) / 10000 AS av FROM a)
SELECT s.s_store_sk, r.av, r.av * 10000 FROM store s JOIN r ON r.ss_store_sk = s.s_store_sk ORDER BY s.s_store_sk
