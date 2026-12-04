-- TOPN 2 ascending: the blank color first; over Product's rows ties at the second kept
WITH c AS (SELECT DISTINCT Color FROM (SELECT Color FROM Product UNION ALL SELECT NULL)),
tc AS (SELECT Color FROM c ORDER BY Color IS NOT NULL, lower(Color) LIMIT 2),
rp AS (SELECT Product, Color, rank() OVER (ORDER BY Color IS NOT NULL, lower(Color)) AS rk FROM Product),
tp AS (SELECT * FROM rp WHERE rk <= 2)
SELECT
  (SELECT string_agg(coalesce(Color, ''), ',' ORDER BY Color IS NOT NULL, lower(Color)) FROM tc),
  (SELECT string_agg(Product, ',' ORDER BY lower(Product)) FROM tp),
  (SELECT count(*) FROM tp)
