-- HASH: text compared case-insensitively without trailing spaces, typed (an integer, a boolean and
-- text differ), ordered arguments
WITH h AS (SELECT hash(lower(rtrim('abc', ' '))) a, hash(lower(rtrim('ABC', ' '))) b, hash(lower(rtrim('abc  ', ' '))) c, hash(lower(rtrim(' abc', ' '))) d)
SELECT a = b, a = c, a = d,
  hash(['int', '1']) = hash(['text', '1']), hash(['int', '1']) = hash(['bool', 'true']),
  hash([1, 2]) = hash([2, 1]), hash(['int', '1', 'text', 'a']) = hash(['int', '1', 'text', 'a'])
FROM h
