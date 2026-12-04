-- blank > 0 is false
SELECT date, min(price) AS v FROM fct_region GROUP BY date HAVING coalesce(min(price), 0) > 0
