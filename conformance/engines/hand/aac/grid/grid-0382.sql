-- each dim_calendar month; each fact on its own
SELECT c.month,
  (SELECT round(avg(a.mw), 4) FROM fct_interconnector a JOIN dim_calendar c2 ON c2.date = a.date WHERE c2.month = c.month) AS x,
  (SELECT round(sum(b.wind_available) / 12, 4) FROM fct_region b JOIN dim_calendar c2 ON c2.date = b.date WHERE c2.month = c.month) AS y
FROM (SELECT DISTINCT month FROM dim_calendar) c
