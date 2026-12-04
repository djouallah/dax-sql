-- PATH from the manager chain: the root first
WITH RECURSIVE ch(k, node, depth) AS (
  SELECT StaffKey, StaffKey, 0 FROM Staff
  UNION ALL
  SELECT ch.k, s.ManagerKey, ch.depth + 1 FROM ch JOIN Staff s ON s.StaffKey = ch.node WHERE s.ManagerKey IS NOT NULL),
p AS (SELECT k, list(node ORDER BY depth DESC) AS items FROM ch GROUP BY k)
SELECT s.StaffKey, s.Name, s.ManagerKey,
  array_to_string(items, '|'),
  len(items),
  coalesce(items[2], 0),
  items[9] IS NULL,
  CAST(items[len(items)] AS VARCHAR),
  list_contains(items, 2),
  true
FROM Staff s JOIN p ON p.k = s.StaffKey ORDER BY s.StaffKey
