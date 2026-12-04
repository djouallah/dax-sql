-- SEARCH / CONTAINSSTRING: case-insensitive, accent-sensitive (ø folds to o in the culture);
-- FIND, SUBSTITUTE: case-sensitive; SUBSTITUTE of a blank is blank
SELECT CustomerKey,
  instr(replace(lower(coalesce(City, '')), 'ø', 'o'), replace(lower('ö'), 'ø', 'o')),
  instr(coalesce(City, ''), 'Ö'),
  instr(replace(lower(coalesce(City, '')), 'ø', 'o'), replace(lower('O'), 'ø', 'o')),
  replace(Customer, 'ø', 'o'),
  contains(replace(lower(coalesce(Customer, '')), 'ø', 'o'), replace(lower('Ö'), 'ø', 'o'))
FROM Customer WHERE CustomerKey <= 14
ORDER BY CustomerKey
