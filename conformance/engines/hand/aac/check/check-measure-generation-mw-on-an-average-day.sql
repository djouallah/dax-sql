-- [Generation MW] / [Days with output] per day
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary))
SELECT w.date, sum(greatest(coalesce(s.mw, 0), 0))::DOUBLE / count(DISTINCT s.date)
FROM w JOIN fct_summary s ON s.date = w.date
GROUP BY w.date HAVING count(DISTINCT s.date) > 0 ORDER BY w.date
