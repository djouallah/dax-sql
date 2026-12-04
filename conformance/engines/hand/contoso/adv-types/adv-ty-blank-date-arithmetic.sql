-- A blank in date arithmetic is 0 (a date plus or minus it is the date; it minus a date is minus
-- the date's serial, days from 1899-12-30; plus a time is that time on day 0); EOMONTH, EDATE and
-- DATEDIFF of a blank are blank.
WITH b AS (SELECT NULL::INTEGER AS x, NULL::DATE AS d)
SELECT DATE '2024-01-01' + coalesce(x, 0), DATE '2024-01-01' - coalesce(x, 0),
       coalesce(x, 0) - datediff('day', DATE '1899-12-30', DATE '2024-01-01'),
       (DATE '1899-12-30' + coalesce(x, 0)) + TIME '06:00:00',
       last_day(d), d + INTERVAL 1 MONTH, datediff('day', d, DATE '2024-01-01'), datediff('month', DATE '2024-01-01', d)
FROM b
