-- FORMAT of dates and times: named formats (Short/Long Date, Long/Short Time, General Date: no time
-- part when it is midnight; c, ddddd, dddddd alike), custom tokens (m is minutes after h, a/p the
-- first letter of am/pm in the pattern's case, q quarter, y day of year, w weekday with Sunday 1,
-- ww week of the year with week 1 holding January 1 and weeks starting Sunday, \ a literal), a date
-- with a number pattern is its serial number (days since 1899-12-30), and a serial number with a
-- date pattern is that date
WITH d AS (
  SELECT TIMESTAMP '2024-01-05 00:00:00' AS d0, TIMESTAMP '2024-08-05 00:00:00' AS d5,
    TIMESTAMP '2024-12-31 00:00:00' AS d7, TIMESTAMP '2024-01-05 15:04:09' AS t,
    TIMESTAMP '2024-01-05 09:04:09' AS t9,
    TIMESTAMP '1899-12-30 00:00:00' + to_microseconds(CAST(round(45296.5 * 86400000000) AS BIGINT)) AS s
),
g AS (
  SELECT *,
    CASE WHEN t::TIME = TIME '00:00:00' THEN strftime(t, '%-m/%-d/%Y') ELSE strftime(t, '%-m/%-d/%Y %-I:%M:%S %p') END AS gt,
    CASE WHEN d0::TIME = TIME '00:00:00' THEN strftime(d0, '%-m/%-d/%Y') ELSE strftime(d0, '%-m/%-d/%Y %-I:%M:%S %p') END AS gd,
    CASE WHEN s::TIME = TIME '00:00:00' THEN strftime(s, '%-m/%-d/%Y') ELSE strftime(s, '%-m/%-d/%Y %-I:%M:%S %p') END AS gs
  FROM d
)
SELECT
  strftime(d0, '%-m/%-d/%Y'),
  strftime(d0, '%A, %B %-d, %Y'),
  strftime(d0, '%d/%m/%Y'),
  strftime(d0, '%b %-d, %y'),
  strftime(d0, '%a %B'),
  'Q' || quarter(d5) || ' ' || strftime(d5, '%Y'),
  dayofyear(d0) || ' ' || (dayofweek(d0) + 1) || ' ' || ((dayofyear(d0) - 1 + dayofweek(date_trunc('year', d0))) // 7 + 1),
  dayofyear(d7) || ' ' || ((dayofyear(d7) - 1 + dayofweek(date_trunc('year', d7))) // 7 + 1),
  strftime(t, '%-I:%M:%S %p'),
  strftime(t, '%H:%M'),
  strftime(t, '%-I:%M ') || lower(left(strftime(t, '%p'), 1)),
  strftime(t9, '%-I:%M:%S %p'),
  strftime(t9, '%H:%M'),
  gt,
  gd,
  gd,
  strftime(d0, '%-m/%-d/%Y'),
  strftime(d0, '%A, %B %-d, %Y'),
  strftime(d0, '%Y') || 'm' || month(d0),
  CAST(date_diff('day', DATE '1899-12-30', d0::DATE) AS VARCHAR),
  gs
FROM g
