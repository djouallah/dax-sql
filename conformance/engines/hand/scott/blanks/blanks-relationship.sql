-- Pets by owner; a pet whose owner is not in emp lands on emp's blank row.
SELECT e.ename, count(*)
FROM pet p LEFT JOIN emp e ON e.empno = p.empno
GROUP BY e.ename
ORDER BY e.ename NULLS FIRST
