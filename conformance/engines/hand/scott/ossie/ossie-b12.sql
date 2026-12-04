SELECT (SELECT COUNT(*) FROM emp) AS e_count, (SELECT SUM(sal) FROM emp) AS e_sal,
  (SELECT COUNT(*) FROM emp) AS m_count, (SELECT SUM(sal) FROM emp) AS m_sal
