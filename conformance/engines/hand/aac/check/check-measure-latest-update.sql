-- [Latest update] ignores every filter: the same on every day of the window
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary))
SELECT w.date, (SELECT max(cutoff) FROM fct_summary) AS v FROM w WHERE v IS NOT NULL ORDER BY w.date
