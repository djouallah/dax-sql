WITH bc AS (SELECT ename, count(*) AS n FROM bonus GROUP BY ename)
SELECT e.mgr, sum(e.sal), coalesce(sum(CASE WHEN e.ename IS NOT NULL THEN bc.n END), 0) FROM emp e LEFT JOIN bc ON bc.ename = e.ename GROUP BY e.mgr
