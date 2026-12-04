-- dim_calendar filters no path to dim_duid: the same count on every day
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary))
SELECT w.date, (SELECT nullif(count(*), 0) FROM dim_duid) AS v FROM w WHERE v IS NOT NULL ORDER BY w.date
