WITH j AS (SELECT e.empno, e.sal, d.deptno, s.grade FROM emp e JOIN dept d ON e.deptno = d.deptno
  JOIN salgrade s ON e.sal BETWEEN s.losal AND s.hisal)
SELECT grade, COUNT(DISTINCT empno) AS emp_count,
  (SELECT SUM(sal) FROM emp WHERE empno IN (SELECT empno FROM j j2 WHERE j2.grade = g.grade)) AS sum_sal,
  COUNT(DISTINCT deptno) AS dept_count
FROM j g GROUP BY grade ORDER BY grade
