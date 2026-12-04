-- CONTAINSSTRING: case-insensitive (accents count), * any text, ? one character, ~ escapes the
-- next; a blank text is ''. CONTAINSSTRINGEXACT: case-sensitive, the search text as it is.
WITH t(k, txt, s, exact) AS (VALUES
  ('a', 'abc', 'a*c', false), ('b', 'abc', 'a?c', false), ('c', 'a*b', '~*', false), ('d', 'abc', 'A', true),
  ('e', 'abc', 'b', true), ('f', 'abc', '', false), ('g', 'Café', 'CAFÉ', false), ('h', NULL, 'a', false),
  ('i', 'Cafe', 'café', false), ('j', 'a*c', '*', true)),
p AS (SELECT *, replace(replace(replace(replace(replace(replace(replace(replace(s, '~*', chr(1)), '~?', chr(2)), '\', '\\'), '%', '\%'), '_', '\_'),
                '*', '%'), '?', '_'), chr(1), '*') AS p0 FROM t),
r AS (SELECT k, CASE WHEN exact THEN strpos(coalesce(txt, ''), s) > 0
                     ELSE lower(coalesce(txt, '')) LIKE '%' || lower(replace(p0, chr(2), '?')) || '%' ESCAPE '\' END AS v FROM p)
SELECT (SELECT v FROM r WHERE k = 'a'), (SELECT v FROM r WHERE k = 'b'), (SELECT v FROM r WHERE k = 'c'), (SELECT v FROM r WHERE k = 'd'),
       (SELECT v FROM r WHERE k = 'e'), (SELECT v FROM r WHERE k = 'f'), (SELECT v FROM r WHERE k = 'g'), (SELECT v FROM r WHERE k = 'h'),
       (SELECT v FROM r WHERE k = 'i'), (SELECT v FROM r WHERE k = 'j')
