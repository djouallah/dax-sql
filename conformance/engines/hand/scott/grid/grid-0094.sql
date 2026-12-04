-- The DAX has no limit: every employee, by number.
SELECT empno, count(comm) FROM emp GROUP BY empno ORDER BY empno
