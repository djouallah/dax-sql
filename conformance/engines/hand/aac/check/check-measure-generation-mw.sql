-- [Generation MW] = SUMX(fct_summary, MAX(mw, 0)) per day; days without rows are blank, dropped
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary))
SELECT w.date, sum(greatest(coalesce(s.mw, 0), 0)) FROM w JOIN fct_summary s ON s.date = w.date
GROUP BY w.date ORDER BY w.date
