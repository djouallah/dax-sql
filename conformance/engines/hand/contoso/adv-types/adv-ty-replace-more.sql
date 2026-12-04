-- REPLACE(text, start, count, new): start and count rounded, a blank new text empty, a number as text;
-- positions and lengths in UTF-16 units (a character past U+FFFF is two)
WITH r AS (
  SELECT t, CAST(round(s) AS INTEGER) AS s, CAST(round(n) AS INTEGER) AS n, coalesce(x, '') AS x
  FROM (VALUES ('abc', 2, 1, NULL), ('12345', 2, 2, 'x'), ('abc', 1.5, 1, 'x'), ('', 1, 0, 'x'), ('abc', 2, 1.9, 'x')) v(t, s, n, x)
),
o AS (SELECT row_number() OVER () AS i, left(t, s - 1) || x || substr(t, s + n) AS v FROM r),
e AS (  -- '😀a' is 3 UTF-16 units; replacing unit 2 with one unit leaves 3
  SELECT length(t) + length(regexp_replace(t, '[^\x{10000}-\x{10FFFF}]', '', 'g')) - 1 + length('x') AS l
  FROM (SELECT '😀a' AS t)
)
SELECT (SELECT v FROM o WHERE i = 1), (SELECT v FROM o WHERE i = 2), (SELECT v FROM o WHERE i = 3),
       (SELECT v FROM o WHERE i = 4), (SELECT l FROM e), (SELECT v FROM o WHERE i = 5)
