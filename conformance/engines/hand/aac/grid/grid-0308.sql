SELECT date, count(DISTINCT date) + CASE WHEN count(*) > count(date) THEN 1 ELSE 0 END AS v FROM fct_summary
WHERE price IN (-20.25, 105.87) OR coalesce(price, 0) >= -36.87 GROUP BY date
