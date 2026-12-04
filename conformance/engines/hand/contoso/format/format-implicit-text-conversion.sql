-- A value converted to text by &: a number as the general number (up to 15 significant digits,
-- E+ for large ones), a date as M/D/YYYY with the time when it has one, a boolean as TRUE/FALSE
SELECT
  printf('%.15G', 3.0::DOUBLE),
  printf('%.15G', 0.1::DOUBLE + 0.2::DOUBLE),
  CASE WHEN a::TIME = TIME '00:00:00' THEN strftime(a, '%-m/%-d/%Y') ELSE strftime(a, '%-m/%-d/%Y %-I:%M:%S %p') END,
  CASE WHEN b::TIME = TIME '00:00:00' THEN strftime(b, '%-m/%-d/%Y') ELSE strftime(b, '%-m/%-d/%Y %-I:%M:%S %p') END,
  upper(CAST(true AS VARCHAR)),
  printf('%.15G', 1e20::DOUBLE)
FROM (SELECT TIMESTAMP '2024-01-05 00:00:00' AS a, TIMESTAMP '2024-01-05 15:04:09' AS b)
