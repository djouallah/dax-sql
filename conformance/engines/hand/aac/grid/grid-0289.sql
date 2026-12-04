SELECT date, round(avg(price), 4) * 2 AS a, coalesce(round(avg(price), 4), 0) + 1 AS b, coalesce(round(avg(price), 4), 0) AS c FROM fct_summary GROUP BY date
