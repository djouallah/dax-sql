-- VALUES(store name): the names (store has no blank row: its relationships rely on referential integrity)
WITH n AS (
  SELECT s.s_store_name AS name, SUM(ss.ss_ext_sales_price) AS rev
  FROM store s LEFT JOIN store_sales ss ON ss.ss_store_sk = s.s_store_sk GROUP BY ALL
), k AS (SELECT name, rev, COALESCE(rev, 0) AS v FROM n)
SELECT name, rev,
  (SELECT count(*) FROM k k2 WHERE k2.v > k.v) + 1 AS r,
  (SELECT count(DISTINCT k2.v) FROM k k2 WHERE k2.v < k.v) + 1 AS rd
FROM k
ORDER BY r, name NULLS FIRST
