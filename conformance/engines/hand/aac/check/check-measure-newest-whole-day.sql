-- [Newest whole day] ignores every filter
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary))
SELECT w.date, (SELECT max(date) FROM fct_summary_daily) AS v FROM w WHERE v IS NOT NULL ORDER BY w.date
