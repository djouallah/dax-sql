WITH p AS (SELECT p.* FROM pet p JOIN emp e ON p.empno = e.empno)
SELECT species,
  COUNT(DISTINCT empno) AS owners,
  (SELECT SUM(sal) FROM emp WHERE empno IN (SELECT empno FROM p p2 WHERE p2.species = g.species)) AS owners_sal,
  COUNT(*) AS pets, SUM(age) AS sum_age
FROM p g GROUP BY species ORDER BY species
