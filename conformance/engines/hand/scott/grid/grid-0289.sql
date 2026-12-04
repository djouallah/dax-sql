SELECT b.comm,
  (SELECT count(e.comm) FROM emp e WHERE e.ename IN (SELECT b2.ename FROM bonus b2 WHERE b2.comm IS NOT DISTINCT FROM b.comm))
FROM bonus b GROUP BY b.comm
