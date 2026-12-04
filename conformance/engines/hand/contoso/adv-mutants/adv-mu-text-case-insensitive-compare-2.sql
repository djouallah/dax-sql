-- Each name (with Product's blank row): SEARCH and CONTAINSSTRING ignore case, FIND, EXACT and CONTAINSSTRINGEXACT do not.
WITH k AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL)
SELECT Name,
  instr(lower(coalesce(Name, '')), lower('BIKE')),
  instr(coalesce(Name, ''), 'BIKE'),
  coalesce(Name, '') = 'jersey',
  contains(lower(coalesce(Name, '')), lower('BIKE')),
  contains(coalesce(Name, ''), 'Bike')
FROM k ORDER BY Name NULLS FIRST
