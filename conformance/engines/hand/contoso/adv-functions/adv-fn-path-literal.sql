WITH t AS (SELECT 'a|b|c' AS p, '' AS e, '1|12|3' AS q, 'a|b' AS r)
SELECT len(string_split(p, '|')),
  len(string_split(e, '|')),
  string_split(p, '|')[2],
  list_reverse(string_split(p, '|'))[3],
  list_contains(string_split(q, '|'), '2'),
  true
FROM t
