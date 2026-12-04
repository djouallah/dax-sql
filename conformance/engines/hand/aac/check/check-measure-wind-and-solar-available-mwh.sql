-- [Wind and solar available MWh] = SUM(fct_curtailment_region[available_mwh]) per dim_calendar date, over the
-- newest week fct_summary holds; days with a blank sum are dropped by SUMMARIZECOLUMNS.
WITH newest AS (SELECT max(date) AS d FROM fct_summary)
SELECT c.date, sum(r.available_mwh) AS v
FROM dim_calendar c CROSS JOIN newest
JOIN fct_curtailment_region r ON r.date = c.date
WHERE c.date > newest.d - INTERVAL 7 DAY AND c.date <= newest.d
GROUP BY c.date
HAVING sum(r.available_mwh) IS NOT NULL
ORDER BY c.date
