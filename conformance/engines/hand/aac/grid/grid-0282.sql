SELECT round(avg(mw), 4) AS v FROM fct_summary WHERE coalesce(price, 0) >= -38.76 AND coalesce(price, 0) <= 44.87
