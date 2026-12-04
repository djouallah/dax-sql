-- BLANK / n = BLANK
SELECT ename, CAST(sum(comm) AS DOUBLE) / nullif(count(*), 0) FROM emp GROUP BY ename
