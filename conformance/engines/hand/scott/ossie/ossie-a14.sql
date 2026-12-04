WITH d AS (SELECT deptno, AVG(CAST(sal AS DOUBLE)) AS a FROM emp GROUP BY deptno)
SELECT e.deptno, COUNT(*) AS emp_count
FROM emp e JOIN d ON e.deptno = d.deptno
WHERE e.sal > d.a
GROUP BY e.deptno ORDER BY e.deptno
