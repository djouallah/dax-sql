-- Staff paths walked from each person up to the top; depth and the path's second person.
WITH RECURSIVE up(StaffKey, cur, depth, path) AS (
  SELECT StaffKey, ManagerKey, 1, [StaffKey] FROM Staff
  UNION ALL SELECT up.StaffKey, m.ManagerKey, depth + 1, list_prepend(m.StaffKey, path)
  FROM up JOIN Staff m ON m.StaffKey = up.cur),
p AS (SELECT StaffKey, arg_max(path, depth) AS path, max(depth) AS depth FROM up GROUP BY StaffKey),
s AS (SELECT st.Name, p.depth, (SELECT Name FROM Staff x WHERE x.StaffKey = p.path[2]) AS lvl2 FROM Staff st JOIN p USING (StaffKey))
SELECT lvl2, depth, count(*), string_agg(Name, ',' ORDER BY Name) FROM s GROUP BY ALL ORDER BY lvl2 NULLS FIRST, depth
