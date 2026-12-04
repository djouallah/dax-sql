SELECT (SELECT COUNT(*) FROM emp e WHERE e.empno IN (SELECT empno FROM pet)) AS e_count,
  (SELECT SUM(sal) FROM emp e WHERE e.empno IN (SELECT empno FROM pet)) AS e_sal,
  (SELECT COUNT(*) FROM pet p WHERE p.empno IN (SELECT empno FROM emp)) AS p_count,
  (SELECT SUM(age) FROM pet p WHERE p.empno IN (SELECT empno FROM emp)) AS p_age
