-- x / x: BLANK when x is blank or 0
WITH s AS (SELECT "time", round(avg(price), 4) AS p FROM fct_summary GROUP BY "time")
SELECT "time", CASE WHEN p IS NULL OR p = 0 THEN NULL ELSE p::DOUBLE / p END AS r FROM s
