-- Per hire date: the bonus commissions of its employees (by name), and their pets.
WITH h AS (SELECT hiredate, ename, empno FROM emp)
SELECT h.hiredate,
  (SELECT sum(b.comm) FROM bonus b WHERE b.ename IN (SELECT ename FROM emp x WHERE x.hiredate = h.hiredate)),
  coalesce((SELECT count(*) FROM pet p WHERE p.empno IN (SELECT empno FROM emp x WHERE x.hiredate = h.hiredate)), 0)
FROM (SELECT DISTINCT hiredate FROM emp) h
