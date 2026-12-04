-- CALENDAR: one row per day from the start's date to the end's date, times dropped.
SELECT d::DATE AS Date
FROM generate_series(CAST(TIMESTAMP '2024-02-28 00:00:00' + INTERVAL 18 HOUR AS DATE),
                     CAST(TIMESTAMP '2024-03-01 00:00:00' + INTERVAL 6 HOUR AS DATE), INTERVAL 1 DAY) t(d)
ORDER BY 1
