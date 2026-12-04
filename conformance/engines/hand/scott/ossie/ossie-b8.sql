SELECT deptno, SUM(sal) AS sum_sal, COUNT(*) AS colleagues FROM emp GROUP BY deptno ORDER BY deptno
