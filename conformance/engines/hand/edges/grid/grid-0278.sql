-- every product's Code; Sales Amount over its sales lines, Target Amount over the Target rows of its
-- Brand (BLANK = BLANK)
SELECT c.Code,
  (SELECT SUM(s.Quantity * s."Unit Price") FROM Sales AS s
     WHERE s.ProductKey IN (SELECT p.ProductKey FROM Product AS p WHERE p.Code IS NOT DISTINCT FROM c.Code)) AS x,
  (SELECT SUM(t.Target) FROM Target AS t
     WHERE COALESCE(t.Brand, '') IN (SELECT COALESCE(p.Brand, '') FROM Product AS p WHERE p.Code IS NOT DISTINCT FROM c.Code)) AS y
FROM (SELECT DISTINCT Code FROM Product) AS c
