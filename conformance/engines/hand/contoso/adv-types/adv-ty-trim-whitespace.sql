-- DAX TRIM: removes leading and trailing spaces (U+0020 only) and collapses inner runs of spaces to one.
WITH t(k, s) AS (VALUES
  ('a', '  a   b  '), ('b', chr(160) || 'a'), ('c', chr(9) || 'a'), ('d', ' '), ('e', '  '), ('f', 'a' || chr(12288)), ('h', 'a' || chr(160) || chr(160) || 'b')),
r AS (SELECT k, regexp_replace(trim(s, ' '), ' {2,}', ' ', 'g') AS v FROM t)
SELECT (SELECT v FROM r WHERE k = 'a'),
       (SELECT length(v) FROM r WHERE k = 'b'),
       (SELECT length(v) FROM r WHERE k = 'c'),
       (SELECT v FROM r WHERE k = 'd'),
       (SELECT length(v) FROM r WHERE k = 'e'),
       (SELECT length(v) FROM r WHERE k = 'f'),
       (SELECT v IS NULL FROM r WHERE k = 'd'),
       (SELECT v = 'a b' FROM r WHERE k = 'h')
