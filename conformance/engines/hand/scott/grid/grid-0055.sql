WITH o AS (SELECT DISTINCT deptno FROM emp),
x AS (SELECT o.deptno, count(*) AS x FROM (SELECT DISTINCT e.deptno, b.ename, b.job, b.sal, b.comm FROM emp e JOIN bonus b ON b.ename = e.ename) o
      JOIN bonus b ON b.ename IS NOT DISTINCT FROM o.ename AND b.job IS NOT DISTINCT FROM o.job AND b.sal IS NOT DISTINCT FROM o.sal AND b.comm IS NOT DISTINCT FROM o.comm
      GROUP BY o.deptno),
y AS (SELECT o.deptno, count(DISTINCT b.empno) AS y FROM emp o JOIN emp b ON b.mgr = o.empno GROUP BY o.deptno)
SELECT o.deptno, coalesce(x.x, 0), coalesce(y.y, 0)
FROM o LEFT JOIN x ON x.deptno IS NOT DISTINCT FROM o.deptno LEFT JOIN y ON y.deptno IS NOT DISTINCT FROM o.deptno
