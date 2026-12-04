WITH n AS (SELECT COUNT(*) AS nodes FROM Node),
d AS (
  WITH RECURSIVE p(Key, cur, len) AS (
    SELECT Key, Parent, 1 FROM Node
    UNION ALL
    SELECT p.Key, n.Parent, p.len + 1 FROM p JOIN Node n ON n.Key = p.cur
  )
  SELECT MAX(len) AS depth FROM (SELECT Key, MAX(len) AS len FROM p GROUP BY Key)
),
f(name, ord) AS (VALUES ('Plain', 0), ('Percent', 1), ('Dynamic', 2))
SELECT f.name,
  CASE WHEN f.name = 'Percent' THEN n.nodes / 100 ELSE n.nodes END,
  CASE WHEN f.name = 'Percent' THEN d.depth / 100 ELSE d.depth END
FROM f, n, d
ORDER BY f.name
