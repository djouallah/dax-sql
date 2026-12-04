WITH ds AS (SELECT deptno, SUM(sal) AS s FROM emp GROUP BY deptno),
  top AS (SELECT deptno FROM ds WHERE (SELECT COUNT(*) FROM ds x WHERE x.s > ds.s) < 2)
SELECT job, SUM(sal) AS sum_sal FROM emp
WHERE deptno IN (SELECT deptno FROM top)
GROUP BY job ORDER BY job
