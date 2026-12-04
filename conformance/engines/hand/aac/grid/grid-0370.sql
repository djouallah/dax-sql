-- BLANK * 2 is blank, BLANK + 1 is 1
SELECT date, min(price) * 2 AS a, coalesce(min(price), 0) + 1 AS b, coalesce(min(price), 0) AS c
FROM fct_region GROUP BY date
