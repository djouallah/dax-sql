-- Team size: rows of Staff whose PATH contains the person's key.
WITH RECURSIVE walk(StaffKey, cur, path) AS (
  SELECT StaffKey, ManagerKey, CAST(StaffKey AS VARCHAR) FROM Staff
  UNION ALL
  SELECT w.StaffKey, s.ManagerKey, CAST(s.StaffKey AS VARCHAR) || '|' || w.path
  FROM walk w JOIN Staff s ON s.StaffKey = w.cur
),
p AS (SELECT StaffKey, string_split(path, '|') AS items FROM walk WHERE cur IS NULL)
SELECT s.StaffKey, s.Name,
       (SELECT NULLIF(count(*), 0) FROM p WHERE list_contains(p.items, CAST(s.StaffKey AS VARCHAR)))
FROM Staff s
