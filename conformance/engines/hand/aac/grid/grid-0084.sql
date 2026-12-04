WITH x AS (SELECT c.year, round(avg(f.price), 4) AS x FROM fct_summary f JOIN dim_calendar c ON c.date = f.date GROUP BY c.year),
     y AS (SELECT c.year, avg(f.output_mwh) AS y FROM fct_summary_daily f JOIN dim_calendar c ON c.date = f.date GROUP BY c.year)
SELECT c.year, x.x, y.y FROM (SELECT DISTINCT year FROM dim_calendar) c
LEFT JOIN x ON x.year = c.year LEFT JOIN y ON y.year = c.year
