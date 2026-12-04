-- sum of comm over the distinct owners (emps) of the species' pets
SELECT s.species, (SELECT sum(e.comm) FROM emp e WHERE e.empno IN (SELECT p.empno FROM pet p WHERE p.species IS NOT DISTINCT FROM s.species))
FROM (SELECT DISTINCT p.species FROM pet p JOIN emp e ON e.empno = p.empno) s
