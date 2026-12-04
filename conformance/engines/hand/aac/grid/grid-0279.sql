SELECT date, count(DISTINCT date) AS v FROM fct_summary WHERE cutoff IS NOT NULL GROUP BY date
