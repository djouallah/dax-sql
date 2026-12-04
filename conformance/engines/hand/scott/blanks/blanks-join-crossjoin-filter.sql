-- DAX = treats BLANK as 0 (and BLANK = BLANK holds); == matches BLANK only with BLANK.
SELECT
  nullif(count(*) FILTER (WHERE coalesce(p.empno, 0) = coalesce(e.mgr, 0)), 0),
  nullif(count(*) FILTER (WHERE p.empno IS NOT DISTINCT FROM e.mgr), 0),
  nullif(count(*) FILTER (WHERE coalesce(p.empno, 0) = coalesce(e.mgr, 0) AND p.empno IS NULL), 0)
FROM emp e CROSS JOIN pet p
