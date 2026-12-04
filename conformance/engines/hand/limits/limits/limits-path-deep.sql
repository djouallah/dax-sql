WITH RECURSIVE p(Key, cur, len) AS (
  SELECT Key, Key, 1 FROM Node
  UNION ALL
  SELECT p.Key, n.Parent, p.len + 1 FROM p JOIN Node n ON n.Key = p.cur WHERE n.Parent IS NOT NULL
),
agg AS (SELECT Key, MAX(len) AS len, arg_max(cur, len) AS root FROM p GROUP BY Key)
SELECT Key, len, root FROM agg WHERE Key >= 30 ORDER BY Key
