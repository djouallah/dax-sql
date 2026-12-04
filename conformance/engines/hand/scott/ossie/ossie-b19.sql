SELECT job, SUM(sal) AS sum_sal FROM emp
WHERE deptno IN (SELECT deptno FROM emp WHERE job = 'SALESMAN')
GROUP BY job ORDER BY job
