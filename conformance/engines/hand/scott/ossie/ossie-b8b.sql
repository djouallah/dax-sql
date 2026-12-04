WITH e AS (SELECT DISTINCT e.empno, e.ename, e.sal FROM bonus b JOIN emp e ON b.ename = e.ename)
SELECT e.ename, e.sal AS sal,
  (SELECT COUNT(*) FROM (SELECT DISTINCT ename, job, sal, comm FROM bonus b WHERE b.ename = e.ename)) AS bonuses,
  (SELECT SUM(comm) FROM (SELECT DISTINCT ename, job, sal, comm FROM bonus b WHERE b.ename = e.ename)) AS bonus,
  (SELECT COUNT(*) FROM pet p WHERE p.empno = e.empno) AS pets
FROM e ORDER BY e.ename
