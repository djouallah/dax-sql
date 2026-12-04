SELECT deptno, count(*) AS v FROM dept GROUP BY deptno ORDER BY v DESC, deptno NULLS FIRST
