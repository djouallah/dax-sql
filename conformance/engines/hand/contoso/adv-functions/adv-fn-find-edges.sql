-- FIND: case-sensitive, literal, 1-based from a start; not found: the NotFoundValue
SELECT
  strpos('aBc', 'B'),
  coalesce(nullif(strpos('aBc', 'b'), 0), 0),
  coalesce(nullif(strpos('a?c', '?'), 0), 0),
  3 - 1 + strpos(substr('aaa', 3), 'a'),
  1,
  coalesce(nullif(strpos('', 'a'), 0), -1),
  strpos(CAST(12345 AS VARCHAR), CAST(3 AS VARCHAR))
