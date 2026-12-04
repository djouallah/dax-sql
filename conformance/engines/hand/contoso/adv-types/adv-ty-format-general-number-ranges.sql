-- General Number (and the empty pattern): 15 significant digits; exponent form E+nn from 1E15 up,
-- small numbers written out in full
WITH n(i, x) AS (VALUES (1, 0.0000123::DOUBLE), (2, 1::DOUBLE / 3), (3, -1E-10::DOUBLE), (4, 123456789012::DOUBLE), (5, 1E15::DOUBLE),
  (6, 1E16::DOUBLE), (7, 2::DOUBLE / 3), (8, 1E-5::DOUBLE)),
e AS (SELECT i, x, printf('%.14e', abs(x)) AS s FROM n),
p AS (SELECT i, x, rtrim(replace(split_part(s, 'e', 1), '.', ''), '0') AS digits, CAST(split_part(s, 'e', 2) AS INTEGER) AS ex FROM e),
t AS (SELECT list(CASE WHEN x <> 0 AND abs(x) < 1e-4 THEN CASE WHEN x < 0 THEN '-' ELSE '' END || '0.' || repeat('0', -ex - 1) || digits
  ELSE printf('%.15G', x) END ORDER BY i) AS l FROM p)
SELECT l[1], l[2], l[3], l[4], l[5], l[6], l[7], l[8] FROM t
