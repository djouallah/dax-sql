-- [Storage MWh] = SUM(dim_duid[StorageMWh]); dim_calendar does not filter dim_duid (no relationship
-- path from dim_calendar to dim_duid), so every day of the newest week fct_summary holds shows the
-- whole total; a blank total drops the rows.
WITH newest AS (SELECT max(date) AS d FROM fct_summary),
     tot AS (SELECT sum(StorageMWh) AS s FROM dim_duid)
SELECT c.date, tot.s
FROM dim_calendar c, newest, tot
WHERE c.date > newest.d - INTERVAL 7 DAY AND c.date <= newest.d AND tot.s IS NOT NULL
ORDER BY c.date
