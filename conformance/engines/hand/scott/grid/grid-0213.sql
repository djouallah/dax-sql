SELECT pname, avg(CAST(sal AS DOUBLE)) FROM (SELECT DISTINCT p.pname, e.empno, e.sal FROM pet p JOIN emp e ON p.empno = e.empno) GROUP BY pname
