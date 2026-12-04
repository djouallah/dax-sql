-- every year of dim_calendar; AVERAGE of a decimal: 4 places
WITH y AS (SELECT DISTINCT year FROM dim_calendar),
     x AS (SELECT c.year, round(avg(i.mw), 4) AS x FROM fct_interconnector i JOIN dim_calendar c ON c.date = i.date GROUP BY c.year),
     s AS (SELECT c.year, round(avg(f.price), 4) AS y FROM fct_summary f JOIN dim_calendar c ON c.date = f.date GROUP BY c.year)
SELECT y.year, x.x, s.y FROM y LEFT JOIN x ON x.year IS NOT DISTINCT FROM y.year LEFT JOIN s ON s.year IS NOT DISTINCT FROM y.year
