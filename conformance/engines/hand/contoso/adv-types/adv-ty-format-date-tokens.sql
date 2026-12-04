-- FORMAT date tokens: d dd ddd dddd, m mm mmm mmmm, yy yyyy, h hh n nn s ss, AMPM, ttttt (long
-- time), w (weekday, Sunday 1), q (quarter), y (day of year), am/pm in lower case
WITH d AS (SELECT TIMESTAMP '2024-03-05 07:08:09' AS a, TIMESTAMP '2024-03-05 19:08:09' AS b, TIMESTAMP '2024-03-05 00:00:00' AS c, TIMESTAMP '2024-03-05 00:30:00' AS e)
SELECT
  strftime(a, '%-d %d %a %A'),
  strftime(a, '%-m %m %b %B'),
  strftime(a, '%y %Y'),
  strftime(a, '%-H %H %-M %M %-S %S'),
  strftime(b, '%I:%M:%S %p'),
  strftime(b, '%-I:%M:%S %p'),
  (dayofweek(c) + 1) || ' ' || quarter(c) || ' ' || dayofyear(c),
  strftime(e, '%-I:%M ') || lower(strftime(e, '%p'))
FROM d
