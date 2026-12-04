WITH n AS (SELECT COUNT(*) AS nodes FROM Node),
d AS (
  WITH RECURSIVE p(Key, cur, len) AS (
    SELECT Key, Parent, 1 FROM Node
    UNION ALL
    SELECT p.Key, n.Parent, p.len + 1 FROM p JOIN Node n ON n.Key = p.cur
  )
  SELECT MAX(len) AS depth FROM (SELECT Key, MAX(len) AS len FROM p GROUP BY Key)
)
SELECT format('{:,}', n.nodes) AS plain, n.nodes / 100 AS percent, d.depth AS dynamic FROM n, d
