SELECT date, round(avg(mw), 4) AS v FROM fct_summary GROUP BY date ORDER BY v DESC NULLS LAST, date NULLS FIRST
