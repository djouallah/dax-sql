-- AVERAGEX of a fixed decimal measure skips blank revenues (the item table's blank row): exact SUM / COUNT
-- rounded half away from zero to 4 places, as AVERAGE of a fixed decimal column
WITH s AS (SELECT ss_store_sk, SUM(ss_ext_sales_price) AS r FROM store_sales GROUP BY ALL),
     i AS (SELECT ss_item_sk, SUM(ss_ext_sales_price) AS r FROM store_sales GROUP BY ALL),
     q AS (
       SELECT 1 AS k, CAST(round(SUM(r) * 10000) AS HUGEINT) AS s, NULLIF(COUNT(r), 0) AS n FROM s
       UNION ALL SELECT 2, CAST(round(SUM(r) * 10000) AS HUGEINT), NULLIF(COUNT(r), 0) FROM i
       UNION ALL SELECT 3, CAST(round(SUM(ss_net_profit) * 10000) AS HUGEINT), NULLIF(COUNT(ss_net_profit), 0) FROM store_sales),
     a AS (SELECT k, sign(s) * ((2 * abs(s) + n) // (2 * n)) / 10000 AS v FROM q)
SELECT (SELECT v FROM a WHERE k = 1), (SELECT v FROM a WHERE k = 2), (SELECT v FROM a WHERE k = 3),
  (SELECT MEDIAN(CAST(ss_ext_sales_price AS DOUBLE)) FROM store_sales)
