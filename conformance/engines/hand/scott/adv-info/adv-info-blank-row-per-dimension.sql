-- On a Direct Lake model every table on the one side of a relationship (dept: emp_to_dept, emp:
-- pet_to_owner and bonus_to_emp) has its blank row, whether or not a key on the many side is
-- unmatched: VALUES counts its keys and the blank row, DISTINCT its keys only.
WITH d AS (SELECT count(DISTINCT deptno) + 1 AS vals, count(DISTINCT deptno) AS dist FROM dept),
     e AS (SELECT count(DISTINCT ename) + 1 AS vals, count(DISTINCT ename) AS dist FROM emp)
SELECT d.vals - d.dist, e.vals - e.dist FROM d, e
