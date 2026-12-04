-- numbers to text: 15 significant digits, exponent form E+nn only for large numbers (small ones written out in full);
-- currency to 4 decimals; dates US style
WITH n(i, x) AS (VALUES (1, 1.0::DOUBLE / 3), (2, 0.1::DOUBLE + 0.2::DOUBLE), (3, 1E+20::DOUBLE), (4, 1E-7::DOUBLE)),
e AS (SELECT i, x, printf('%.14e', x) AS s FROM n),
p AS (SELECT i, x, rtrim(replace(split_part(s, 'e', 1), '.', ''), '0') AS digits, CAST(split_part(s, 'e', 2) AS INTEGER) AS ex FROM e),
t AS (SELECT list(CASE WHEN abs(x) < 1e-4 AND x > 0 THEN '0.' || repeat('0', -ex - 1) || digits ELSE printf('%.15G', x) END ORDER BY i) AS l FROM p)
SELECT l[1], l[2], l[3], l[4],
  CAST(round(1.23456, 4) AS VARCHAR),
  strftime(DATE '2024-02-29', '%-m/%-d/%Y'),
  strftime(DATE '2024-02-29' + INTERVAL 13 HOUR + INTERVAL 5 MINUTE, '%-m/%-d/%Y %-I:%M:%S %p'),
  upper(CAST(true AS VARCHAR))
FROM t
