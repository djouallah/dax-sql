-- FORMAT day and month names with ja-JP: the names come out in English
WITH d AS (SELECT DATE '2024-03-05' AS dt)
SELECT strftime(dt, '%A'), strftime(dt, '%a'), strftime(dt, '%b') FROM d
