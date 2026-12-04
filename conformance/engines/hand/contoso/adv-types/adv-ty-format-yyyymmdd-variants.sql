-- FORMAT ISO-like patterns: mm after hh is minutes, T and escaped hyphens are literal
WITH d AS (SELECT TIMESTAMP '2024-03-05 00:00:00' AS dt, TIMESTAMP '2024-03-05 07:08:09' AS ts)
SELECT strftime(dt, '%Y%m%d'), strftime(ts, '%Y-%m-%d %H:%M'), strftime(dt, '%m/%d/%Y'), strftime(dt, '%-m/%-d/%y'),
  strftime(dt, '%d-%b-%Y'), strftime(ts, '%Y-%m-%dT%H:%M:%S'), strftime(dt, '%Y-%m-%d'), strftime(ts, '%Y-%m-%d %H:%M:%S')
FROM d
