-- Each name, then the grand total (blank name) last.
SELECT ename, v FROM (
  SELECT ename, sum(sal) AS v, 0 AS lvl FROM emp GROUP BY ename
  UNION ALL
  SELECT NULL, sum(sal), 1 FROM emp
) ORDER BY lvl, ename
