SELECT job, SUM(sal) AS sum_sal FROM emp GROUP BY job HAVING COUNT(*) > 2 ORDER BY SUM(sal) DESC
