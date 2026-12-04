SELECT b.sal,
  (SELECT count(e.comm) FROM emp e WHERE e.ename IN (SELECT b2.ename FROM bonus b2 WHERE b2.sal IS NOT DISTINCT FROM b.sal))
FROM bonus b GROUP BY b.sal
