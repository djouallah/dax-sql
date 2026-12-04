-- HASONEVALUE(Employee[Title]) is false with no filter on Employee (several titles), so the IF is
-- BLANK, BLANK > 100 is false, the FILTER is empty and COUNTROWS is BLANK for every gender.
-- VALUES(Customer[Gender]) has the blank row of the one side; TOPN 3 by m0 DESC, Gender ASC.
WITH g AS (SELECT DISTINCT Gender FROM Customer UNION ALL SELECT NULL),
     t AS (SELECT DISTINCT Title FROM Employee),
     m AS (SELECT CASE WHEN (SELECT count(*) FROM t) = 1 THEN 1 END AS one)
SELECT g.Gender, NULL::BIGINT AS m0 FROM g, m
ORDER BY m0 DESC NULLS LAST, g.Gender ASC NULLS FIRST
LIMIT 3
