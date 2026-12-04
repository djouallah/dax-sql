-- a: each manager counted once; b: the commissions of those it manages.
WITH j AS (SELECT o.sal, sum(f.comm) AS b FROM emp o LEFT JOIN emp f ON f.mgr = o.empno GROUP BY o.sal),
     a AS (SELECT sal, sum(comm) AS a FROM emp GROUP BY sal)
SELECT j.sal, a.a, j.b FROM j JOIN a ON a.sal IS NOT DISTINCT FROM j.sal
