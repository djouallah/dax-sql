SELECT e.deptno, COUNT(DISTINCT e.empno) AS emp_count, COUNT(DISTINCT s.grade) AS grade_count
FROM emp e JOIN salgrade s ON e.sal BETWEEN s.losal AND s.hisal
GROUP BY e.deptno ORDER BY e.deptno
