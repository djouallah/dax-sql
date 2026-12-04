-- BLANK * 2 = BLANK, BLANK + 1 = 1, COALESCE(BLANK, 0) = 0
SELECT "time", count(DISTINCT "date") * 2 AS a, coalesce(count(DISTINCT "date"), 0) + 1 AS b, coalesce(count(DISTINCT "date"), 0) AS c
FROM fct_summary GROUP BY "time"
