-- Date arithmetic: a date plus or minus a number is a date; a date minus a date is the datetime of
-- the difference's serial (days from 1899-12-30); a date times a number is a number (its serial).
WITH v AS (SELECT (epoch(TIMESTAMP '2024-01-02') - epoch(TIMESTAMP '2024-01-01 12:00:00')) / 86400 AS e)
SELECT DATE '2024-03-01' - 1,
       DATE '1899-12-30' + datediff('day', DATE '2023-01-01', DATE '2024-01-01')::INTEGER,
       TIMESTAMP '1899-12-30' + ((DATE '2024-01-01' + TIME '06:00:00') - TIMESTAMP '2024-01-01'),
       DATE '1899-12-30' + datediff('day', DATE '2024-01-10', DATE '2024-01-01')::INTEGER,
       floor(e)::BIGINT,
       DATE '2024-01-31' + 29,
       1 + DATE '2024-02-28',
       datediff('day', DATE '1899-12-30', DATE '2024-01-01') * 1 + 0.5,
       datediff('day', DATE '1899-12-30', DATE '2024-01-01') * 2
FROM v
