-- BLANK * 2 = BLANK, BLANK + 1 = 1
SELECT "time", min(price) * 2 AS a, coalesce(min(price), 0) + 1 AS b, coalesce(min(price), 0) AS c
FROM fct_region GROUP BY "time"
