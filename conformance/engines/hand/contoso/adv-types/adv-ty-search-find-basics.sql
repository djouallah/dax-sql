-- SEARCH: case-insensitive, ? and * wildcards, ~ escapes; FIND: case-sensitive, literal; an empty find text is 1;
-- not found: the not-found argument
WITH q(k, f, t, s, ci, nf) AS (VALUES
  ('a', 'B', 'abc', 1, true, NULL), ('b', 'B', 'abc', 1, false, -1), ('c', 'b', 'abcb', 3, true, NULL),
  ('d', '', 'abc', 1, false, NULL), ('e', '', 'abc', 2, true, NULL), ('f', '?c', 'abc', 1, true, NULL),
  ('g', 'a*c', 'xxabc', 1, true, NULL), ('h', '~*', 'a*b', 1, true, NULL), ('i', '*', 'a*b', 1, false, NULL),
  ('j', 'É', 'café', 1, true, NULL)),
c AS (  -- the find text, character by character, as a regular expression
  SELECT k, f, t, s, ci, nf,
    list_reduce(list_transform(
      CASE WHEN ci THEN regexp_extract_all(lower(f), '~.|.') ELSE regexp_extract_all(f, '.') END,
      lambda ch: CASE
        WHEN ci AND ch = '*' THEN '.*'
        WHEN ci AND ch = '?' THEN '.'
        WHEN length(ch) = 2 THEN '\Q' || right(ch, 1) || '\E'
        ELSE '\Q' || ch || '\E' END), lambda a, b: a || b, '') AS re,
    CASE WHEN ci THEN lower(substr(t, s)) ELSE substr(t, s) END AS h
  FROM q),
p AS (
  SELECT k, CASE WHEN f = '' THEN 1
    ELSE coalesce(CASE WHEN regexp_matches(h, re, 's') THEN s + length(regexp_extract(h, '^(.*?)' || re, 1, 's')) END, nf) END AS v
  FROM c)
SELECT (SELECT v FROM p WHERE k = 'a'), (SELECT v FROM p WHERE k = 'b'), (SELECT v FROM p WHERE k = 'c'), (SELECT v FROM p WHERE k = 'd'),
       (SELECT v FROM p WHERE k = 'e'), (SELECT v FROM p WHERE k = 'f'), (SELECT v FROM p WHERE k = 'g'), (SELECT v FROM p WHERE k = 'h'),
       (SELECT v FROM p WHERE k = 'i'), (SELECT v FROM p WHERE k = 'j')
