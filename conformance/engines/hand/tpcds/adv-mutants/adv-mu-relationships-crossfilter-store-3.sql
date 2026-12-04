WITH c AS (SELECT i.i_category, count(DISTINCT ss.ss_store_sk) AS n FROM store_sales ss JOIN item i ON i.i_item_sk = ss.ss_item_sk GROUP BY ALL)
SELECT SUM(n), MAX(n) FROM c
