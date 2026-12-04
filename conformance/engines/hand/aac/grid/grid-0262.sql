-- BLANK * 2 = BLANK, BLANK + 1 = 1, COALESCE(BLANK, 0) = 0
WITH s AS (SELECT date, round(avg(mw), 4) AS m FROM fct_summary GROUP BY date)
SELECT date, m * 2 AS a, coalesce(m, 0) + 1 AS b, coalesce(m, 0) AS c FROM s
