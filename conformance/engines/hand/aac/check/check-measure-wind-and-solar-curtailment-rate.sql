-- [Wind and solar curtailment rate] = DIVIDE(100 * curtailed, available) per dim_calendar date over
-- the newest week fct_summary holds; DIVIDE by blank or 0 is blank, and blank rows are dropped.
WITH newest AS (SELECT max(date) AS d FROM fct_summary),
     s AS (
       SELECT c.date, sum(r.curtailed_mwh) AS cur, sum(r.available_mwh) AS av
       FROM dim_calendar c CROSS JOIN newest
       JOIN fct_curtailment_region r ON r.date = c.date
       WHERE c.date > newest.d - INTERVAL 7 DAY AND c.date <= newest.d
       GROUP BY c.date)
SELECT date, 100 * CAST(cur AS DOUBLE) / CAST(av AS DOUBLE)
FROM s
WHERE cur IS NOT NULL AND av IS NOT NULL AND av <> 0
ORDER BY date
