SELECT
  regexp_replace('a-b-c-d', '^((?:[^-]*-){1}[^-]*)-', '\1+'),
  'a-b',
  replace('aAa', 'a', 'x'),
  'abc',
  replace('aaaa', 'aa', 'b'),
  replace(CAST(1001 AS VARCHAR), CAST(0 AS VARCHAR), CAST(9 AS VARCHAR)),
  replace(NULL::VARCHAR, 'a', 'b')
