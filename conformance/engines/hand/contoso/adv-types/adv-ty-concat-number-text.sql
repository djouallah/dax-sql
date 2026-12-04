-- A number as text: a whole number (an integer) in full; a decimal number to 15 significant
-- digits, in E notation from 1E+15 up, else plain, trailing zeros dropped; a fixed decimal plain.
WITH t(k, x, i) AS (VALUES
  ('a', 1 / 3, NULL::BIGINT), ('b', 1E-5, NULL), ('c', NULL, 123456789012345678), ('d', -0.5, NULL), ('e', 2 / 3, NULL),
  ('f', 1E15, NULL), ('g', 1E16, NULL), ('h', 0.1, NULL), ('i', CAST(1.5 AS DECIMAL(19, 4))::DOUBLE, NULL), ('j', 1E-10, NULL),
  ('k', 100 * 1.1::DOUBLE, NULL), ('l', 12345678.9, NULL), ('m', -1E-7, NULL)),
p AS (SELECT k, x, i, CASE WHEN x = 0 THEN 0 ELSE greatest(0, 14 - floor(log10(abs(x))))::INTEGER END AS dec FROM t),
s AS (SELECT k, CASE WHEN i IS NOT NULL THEN i::VARCHAR
                     WHEN x = 0 THEN '0'
                     WHEN abs(x) >= 1E15 THEN regexp_replace(printf('%.14E', x), '\.?0*E', 'E')
                     WHEN dec = 0 THEN printf('%.0f', x)
                     ELSE rtrim(rtrim(printf('%.*f', dec, x), '0'), '.') END AS v FROM p)
SELECT (SELECT v FROM s WHERE k = 'a'), (SELECT v FROM s WHERE k = 'b'), (SELECT v FROM s WHERE k = 'c'), (SELECT v FROM s WHERE k = 'd'),
       (SELECT v FROM s WHERE k = 'e'), (SELECT v FROM s WHERE k = 'f'), (SELECT v FROM s WHERE k = 'g'), (SELECT v FROM s WHERE k = 'h'),
       (SELECT v FROM s WHERE k = 'i'), (SELECT v FROM s WHERE k = 'j'), (SELECT v FROM s WHERE k = 'k'), (SELECT v FROM s WHERE k = 'l'),
       (SELECT v FROM s WHERE k = 'm')
