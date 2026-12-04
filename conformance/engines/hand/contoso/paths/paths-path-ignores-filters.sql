-- PATH walks the whole Staff table even when the rows are filtered to Ed.
WITH RECURSIVE walk(StaffKey, cur, path) AS (
  SELECT StaffKey, ManagerKey, CAST(StaffKey AS VARCHAR) FROM Staff
  UNION ALL
  SELECT w.StaffKey, s.ManagerKey, CAST(s.StaffKey AS VARCHAR) || '|' || w.path
  FROM walk w JOIN Staff s ON s.StaffKey = w.cur
)
SELECT w.path
FROM Staff s JOIN walk w ON w.StaffKey = s.StaffKey AND w.cur IS NULL
WHERE s.Name = 'Ed'
