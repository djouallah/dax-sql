SELECT ename, count(comm) FROM emp WHERE hiredate IS NOT NULL AND mgr IN (7839, 7698) GROUP BY ename
