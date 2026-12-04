WITH j AS (SELECT e.empno, p.pname, p.species FROM emp e JOIN pet p ON p.empno IS NOT DISTINCT FROM e.mgr)  -- DAX: BLANK = BLANK
SELECT species, COUNT(DISTINCT empno) AS reports,
  (SELECT SUM(sal) FROM emp WHERE empno IN (SELECT empno FROM j j2 WHERE j2.species = g.species)) AS reports_sal,
  COUNT(DISTINCT pname) AS pets,
  (SELECT SUM(age) FROM pet WHERE pname IN (SELECT pname FROM j j2 WHERE j2.species = g.species)) AS sum_age
FROM j g GROUP BY species ORDER BY species
