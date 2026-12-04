-- A filter on dim_calendar[date] neither filters fct_summary's columns nor cross-filters dim_time:
-- false on every day of the window
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary))
SELECT w.date, false FROM w ORDER BY w.date
