SELECT deptno, COUNT(*) AS emp_count
FROM emp WHERE sal > (SELECT AVG(CAST(sal AS DOUBLE)) FROM emp)
GROUP BY deptno ORDER BY deptno
