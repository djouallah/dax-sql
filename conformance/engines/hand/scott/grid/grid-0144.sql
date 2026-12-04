-- BLANK > 0 is false
SELECT ename, count(*) FROM emp GROUP BY ename HAVING coalesce(sum(comm), 0) > 0
