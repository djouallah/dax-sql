SELECT (SELECT COUNT(*) FROM emp e WHERE e.mgr IN (SELECT empno FROM emp)) AS e_count,
  (SELECT SUM(sal) FROM emp e WHERE e.mgr IN (SELECT empno FROM emp)) AS e_sal,
  (SELECT COUNT(*) FROM emp m WHERE m.empno IN (SELECT mgr FROM emp)) AS m_count,
  (SELECT SUM(sal) FROM emp m WHERE m.empno IN (SELECT mgr FROM emp)) AS m_sal
