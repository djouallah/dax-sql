SELECT date, count(DISTINCT date) AS v FROM fct_summary WHERE date IS NOT NULL GROUP BY date
