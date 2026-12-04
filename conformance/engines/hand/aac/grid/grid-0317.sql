-- x / x with x = AVERAGE(price) (4 places); 0 divides by BLANK
WITH s AS (SELECT date, round(sum(price) / count(price), 4) AS p FROM fct_summary GROUP BY date)
SELECT date, CASE WHEN p IS NULL THEN NULL WHEN p = 0 THEN 'NaN'::DOUBLE ELSE p::DOUBLE / p END AS r FROM s
