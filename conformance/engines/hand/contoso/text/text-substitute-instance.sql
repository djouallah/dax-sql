-- SUBSTITUTE(text, old, new, n): only the n-th occurrence replaced; none past the last.
WITH s(t, o, n, i) AS (VALUES ('a-b-c', '-', '+', 2), ('a-b-c', '-', '+', 3), ('x--y--z', '--', '=', 2)),
r AS (
  SELECT t, o, n, i, string_split(t, o) AS p FROM s
)
SELECT
  max(CASE WHEN t = 'a-b-c' AND i = 2 THEN v END),
  max(CASE WHEN t = 'a-b-c' AND i = 3 THEN v END),
  max(CASE WHEN t = 'x--y--z' THEN v END),
  replace('a-b-c', '-', '+')
FROM (
  SELECT t, i, CASE WHEN i < len(p)
    THEN replace(array_to_string(p[1:i], chr(1)), chr(1), o) || n || replace(array_to_string(p[i+1:], chr(1)), chr(1), o)
    ELSE t END AS v
  FROM r
)
