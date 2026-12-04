SELECT (SELECT COUNT(*) FROM emp) AS e_count, (SELECT SUM(sal) FROM emp) AS e_sal,
  (SELECT COUNT(*) FROM pet) AS p_count, (SELECT SUM(age) FROM pet) AS p_age
