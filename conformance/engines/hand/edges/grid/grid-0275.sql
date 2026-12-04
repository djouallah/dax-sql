-- Target Amount over the Target rows that join a product (BLANK = BLANK on Brand)
SELECT SUM(t.Target) AS v FROM Target AS t
WHERE EXISTS (SELECT 1 FROM Product AS p WHERE COALESCE(t.Brand, '') = COALESCE(p.Brand, ''))
