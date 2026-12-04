-- named formats: Medium Date dd-MMM-yy, Medium Time hh:mm AM/PM, Short Time HH:mm, Long Time
-- h:mm:ss AM/PM, Short Date M/d/yyyy, Long Date dddd, MMMM d, yyyy; General Date drops the date on
-- the day of serial 0 (30 December 1899); a number is a serial
WITH e AS (SELECT TIMESTAMP '1899-12-30 00:00:00' AS z),
v AS (SELECT z, TIMESTAMP '2024-03-05 19:08:09' AS t, z AS t0, z + INTERVAL 0 DAY AS s0, z + INTERVAL 13 HOUR AS t13,
  z + to_microseconds(CAST(0.5 * 86400000000 AS BIGINT)) AS h, TIMESTAMP '1899-12-30 06:00:00' AS s FROM e)
SELECT
  strftime(t, '%d-%b-%y'),
  strftime(t, '%I:%M %p'),
  strftime(t, '%H:%M'),
  strftime(t0, '%-I:%M:%S %p'),
  CASE WHEN CAST(s0 AS DATE) = CAST(z AS DATE) THEN strftime(s0, '%-I:%M:%S %p') ELSE strftime(s0, '%-m/%-d/%Y %-I:%M:%S %p') END,
  CASE WHEN CAST(t13 AS DATE) = CAST(z AS DATE) THEN strftime(t13, '%-I:%M:%S %p') ELSE strftime(t13, '%-m/%-d/%Y %-I:%M:%S %p') END,
  strftime(h, '%-I:%M:%S %p'),
  strftime(s, '%-m/%-d/%Y'),
  strftime(t, '%A, %B %-d, %Y')
FROM v
