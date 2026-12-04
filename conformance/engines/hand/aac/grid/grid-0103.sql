-- AVERAGE of a fixed decimal column is a fixed decimal (4 places)
SELECT c.year, round(sum(f.mw) / count(f.mw), 4) AS v FROM fct_summary f JOIN dim_calendar c ON f.date = c.date GROUP BY c.year
