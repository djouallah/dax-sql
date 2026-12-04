-- as grid-0266, the joined rows of ProductKey between 1 and 1
WITH j AS (
  SELECT t."Date" AS d, t.StoreKey AS sk, t.Brand AS b, t.Target AS tg, p.ProductKey
  FROM Target AS t
  LEFT JOIN Product AS p ON lower(COALESCE(t.Brand, '')) = lower(COALESCE(p.Brand, ''))
), f AS (SELECT * FROM j WHERE COALESCE(ProductKey, 0) >= 1 AND COALESCE(ProductKey, 0) <= 1),
k AS (SELECT DISTINCT ProductKey FROM f)
SELECT k.ProductKey,
  (SELECT SUM(t.Target) FROM Target AS t
   WHERE EXISTS (SELECT 1 FROM f AS j WHERE j.ProductKey IS NOT DISTINCT FROM k.ProductKey
     AND NOT (j.d IS NULL AND j.sk IS NULL AND j.b IS NULL AND j.tg IS NULL)
     AND j.d IS NOT DISTINCT FROM t."Date" AND j.sk IS NOT DISTINCT FROM t.StoreKey
     AND j.b IS NOT DISTINCT FROM t.Brand AND j.tg IS NOT DISTINCT FROM t.Target)) AS v
FROM k
