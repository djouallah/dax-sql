WITH j AS (SELECT e.empno AS e_no, e.job, m.empno AS m_no FROM emp e JOIN emp m ON e.mgr = m.empno)
SELECT job, COUNT(DISTINCT e_no) AS emp_count, COUNT(DISTINCT m_no) AS managers,
  (SELECT SUM(sal) FROM emp WHERE empno IN (SELECT m_no FROM j j2 WHERE j2.job = g.job)) AS managers_sal
FROM j g GROUP BY job ORDER BY job
