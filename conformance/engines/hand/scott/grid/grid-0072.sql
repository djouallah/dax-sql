-- emp_count / (comm_count = 0 ? BLANK : comm_count): a count over BLANK is infinite.
SELECT ename, CASE WHEN count(comm) = 0 THEN 'Infinity'::DOUBLE ELSE CAST(count(*) AS DOUBLE) / count(comm) END
FROM emp GROUP BY ename
