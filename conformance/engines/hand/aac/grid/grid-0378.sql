-- AVERAGE of a decimal: 4 places
SELECT round(avg(f.mw), 4) AS v FROM fct_interconnector f JOIN dim_calendar c ON c.date = f.date
