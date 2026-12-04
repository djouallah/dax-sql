SELECT d.dname, sum(e.sal) FROM emp e JOIN dept d ON e.deptno = d.deptno WHERE coalesce(d.loc, '') <> 'NEW YORK' GROUP BY d.dname
