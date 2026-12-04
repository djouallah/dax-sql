-- Each person: descendants (people whose path holds them, less themselves), whether nobody reports
-- to them, and the third key from the end of their path.
WITH RECURSIVE up(StaffKey, cur, depth, path) AS (
  SELECT StaffKey, ManagerKey, 1, [StaffKey] FROM Staff
  UNION ALL SELECT up.StaffKey, m.ManagerKey, depth + 1, list_prepend(m.StaffKey, path)
  FROM up JOIN Staff m ON m.StaffKey = up.cur),
p AS (SELECT StaffKey, arg_max(path, depth) AS path FROM up GROUP BY StaffKey)
SELECT s.StaffKey, s.Name, s.ManagerKey,
  (SELECT count(*) FROM p WHERE list_contains(p.path, s.StaffKey)) - 1,
  NOT EXISTS (SELECT 1 FROM Staff x WHERE x.ManagerKey = s.StaffKey),
  CASE WHEN len(p.path) >= 3 THEN p.path[len(p.path) - 2] END
FROM Staff s JOIN p USING (StaffKey) ORDER BY s.StaffKey
