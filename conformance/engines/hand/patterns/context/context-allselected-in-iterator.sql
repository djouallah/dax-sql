-- Inside SUMX(VALUES(Color)), ALLSELECTED(Color) restores the iteration's own table: on a color's
-- row, that color's sales; on the total, the selected colors' total once per color iterated.
WITH s AS (
  SELECT p.Color, sum(sa.Quantity * sa."Net Price") AS a
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  WHERE p.Color IN ('Red', 'Blue', 'Black') GROUP BY p.Color),
cols AS (SELECT DISTINCT Color FROM Product WHERE Color IN ('Red', 'Blue', 'Black'))
SELECT * FROM (
  SELECT s.Color, false AS t, s.a, s.a FROM s
  UNION ALL
  SELECT NULL, true, (SELECT sum(a) FROM s), (SELECT sum(a) FROM s) * (SELECT count(*) FROM cols))
ORDER BY t, Color
