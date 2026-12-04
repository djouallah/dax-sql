-- PATH over the Staff parent-child table, with PATHLENGTH / PATHITEM / PATHITEMREVERSE.
WITH RECURSIVE walk(StaffKey, cur, path) AS (
  SELECT StaffKey, ManagerKey, CAST(StaffKey AS VARCHAR) FROM Staff
  UNION ALL
  SELECT w.StaffKey, s.ManagerKey, CAST(s.StaffKey AS VARCHAR) || '|' || w.path
  FROM walk w JOIN Staff s ON s.StaffKey = w.cur
),
p AS (
  SELECT StaffKey, path FROM walk WHERE cur IS NULL
),
x AS (
  SELECT s.Name, p.path, string_split(p.path, '|') AS items
  FROM Staff s JOIN p ON p.StaffKey = s.StaffKey
)
SELECT Name, path, len(items),
       TRY_CAST(items[2] AS BIGINT),
       CASE WHEN len(items) >= 2 THEN CAST(items[len(items) - 1] AS BIGINT) END,
       CASE WHEN len(items) >= 5 THEN items[5] END
FROM x
