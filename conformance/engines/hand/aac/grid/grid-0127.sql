-- BLANK * 2 is BLANK; BLANK + 1 is 1. dim_duid is on the one side of relationships, so on this
-- Direct Lake model it has its blank row: its DUID group has no rows, but b = BLANK + 1 = 1 is not
-- blank, so SUMMARIZECOLUMNS keeps it (a blank, c blank as COUNTROWS is blank).
SELECT DUID, sum(RegCapMW) * 2 AS a, coalesce(sum(RegCapMW), 0) + 1 AS b, coalesce(sum(RegCapMW), 0) AS c
FROM dim_duid GROUP BY DUID
UNION ALL
SELECT NULL, NULL, 1, NULL
