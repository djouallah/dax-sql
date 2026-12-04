-- Per location: its departments, and the employees of those departments with a commission.
SELECT d.loc, count(DISTINCT d.deptno), coalesce(count(e.comm), 0)
FROM dept d LEFT JOIN emp e ON e.deptno = d.deptno
GROUP BY d.loc
