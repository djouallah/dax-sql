-- ADDCOLUMNS has no context transition: SUM(Sales[Quantity]) is the grand total on every quarter
-- (the blank row of Date included); TOPN 4 by it DESC, then Quarter ASC (blank first), ties kept.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
t AS (SELECT Quarter, (SELECT sum(Quantity) FROM Sales) AS m0 FROM q)
SELECT Quarter, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, Quarter ASC NULLS FIRST) AS r FROM t)
WHERE r <= 4
