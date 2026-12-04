-- TOPN(1, ADDCOLUMNS(VALUES(Customer[City]), m0), [m0] DESC, City ASC). VALUES has the blank row
-- and ''. The test has no CALCULATE: ISINSCOPE false, HASONEVALUE(Customer[Segment]) over every
-- customer false, so blank, not > 1. Then CALCULATE(RANKX(ALL(Customer[Segment]),
-- DISTINCTCOUNT(Date[Year])), PARALLELPERIOD(-1 year)): the expression has no transition, so every
-- segment has the value of the current context, the distinct years of the year back of every
-- date inside Date: rank 1 for every city; TOPN then takes the first city (blank first).
WITH yb AS (
  SELECT count(DISTINCT d."Year") AS n FROM "Date" d
  WHERE d."Date" BETWEEN (SELECT (date_trunc('year', min("Date")) - INTERVAL 1 YEAR)::date FROM "Date")
                     AND (SELECT (date_trunc('year', max("Date")) - INTERVAL 1 DAY)::date FROM "Date")
),
r AS (
  SELECT c.city, CASE WHEN (SELECT n FROM yb) > 0 THEN 1 END AS m0
  FROM (SELECT "City" AS city FROM Customer UNION SELECT NULL) c
)
SELECT city, m0 FROM (
  SELECT city, m0, rank() OVER (ORDER BY coalesce(m0, 0) DESC, city ASC NULLS FIRST) AS rk FROM r)
WHERE rk <= 1
