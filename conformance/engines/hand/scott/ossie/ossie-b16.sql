WITH e AS (SELECT COUNT(*) AS c, SUM(sal) AS s FROM emp WHERE deptno IN (SELECT deptno FROM dept) AND job = 'CLERK'),
  d AS (SELECT COUNT(*) AS n FROM dept)
SELECT d.n AS dept_count, e.c AS emp_count, e.s AS sum_sal, CAST(e.s AS DOUBLE) / d.n AS sal_per_dept FROM e, d
