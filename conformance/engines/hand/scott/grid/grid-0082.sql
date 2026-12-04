-- Per hire date: the departments its employees belong to.
SELECT e.hiredate, count(DISTINCT d.deptno)
FROM emp e JOIN dept d ON d.deptno = e.deptno
GROUP BY e.hiredate
