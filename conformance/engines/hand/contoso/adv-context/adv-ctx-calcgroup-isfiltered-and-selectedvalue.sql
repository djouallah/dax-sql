-- One row per Scale item: x2 = SELECTEDMEASURE() * 2, plus1 = SELECTEDMEASURE() + 1.
WITH items(Scale, f) AS (VALUES ('x2', 0), ('plus1', 1)),
     o AS (SELECT count(*) AS n FROM Sales)
SELECT i.Scale, i.Scale, true, 1, CASE i.f WHEN 0 THEN o.n * 2 ELSE o.n + 1 END
FROM items i, o
ORDER BY i.Scale
