SELECT d.dname, count(*), (SELECT sum(e.sal) FROM emp e JOIN dept d2 ON e.deptno = d2.deptno WHERE d2.dname IS NOT DISTINCT FROM d.dname)
FROM dept d GROUP BY d.dname
