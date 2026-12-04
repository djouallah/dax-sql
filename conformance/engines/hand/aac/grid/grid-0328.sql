WITH x AS (SELECT c.year, round(sum(f.wind_available) / 12, 4) AS x FROM fct_region f JOIN dim_calendar c ON c.date = f.date GROUP BY c.year),
     y AS (SELECT c.year, min(f.price) AS y FROM fct_region_daily f JOIN dim_calendar c ON c.date = f.date GROUP BY c.year)
SELECT c.year, x.x, y.y FROM (SELECT DISTINCT year FROM dim_calendar) c
LEFT JOIN x ON x.year = c.year LEFT JOIN y ON y.year = c.year
