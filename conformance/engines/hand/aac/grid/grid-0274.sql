-- fixed decimal results: 4 places
SELECT c.year,
  (SELECT round(sum(r.solar_curtailed)::DOUBLE / 12, 4) FROM fct_region r JOIN dim_calendar k ON k.date = r.date WHERE k.year = c.year) AS x,
  (SELECT count(DISTINCT s.date) FROM fct_summary s JOIN dim_calendar k ON k.date = s.date WHERE k.year = c.year) AS y
FROM (SELECT DISTINCT year FROM dim_calendar) c
