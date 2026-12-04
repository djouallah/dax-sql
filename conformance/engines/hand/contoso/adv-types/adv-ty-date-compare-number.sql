-- A date compares as its serial (days from 1899-12-30, with the time as a fraction); MIN / MAX of
-- a date and a number is a number.
WITH d AS (SELECT datediff('day', DATE '1899-12-30', DATE '2024-01-01') AS d1,
                  (epoch(TIMESTAMP '2024-01-01 12:00:00') - epoch(TIMESTAMP '1899-12-30')) / 86400 AS dt12)
SELECT d1 = 45292, d1 > 45000, dt12 > 45292, greatest(d1, 45293), least(d1, 10), d1 IN (45292) FROM d
