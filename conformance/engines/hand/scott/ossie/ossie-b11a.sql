SELECT (SELECT COUNT(*) FROM emp e WHERE e.empno IN (SELECT empno FROM pet)) AS e_count,
  (SELECT SUM(sal) FROM emp e WHERE e.empno IN (SELECT empno FROM pet)) AS e_sal,
  (SELECT COUNT(*) FROM pet) AS p_count, (SELECT SUM(age) FROM pet) AS p_age
