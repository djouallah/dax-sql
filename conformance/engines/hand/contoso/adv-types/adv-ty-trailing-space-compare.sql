-- spaces count in comparisons and lengths
SELECT 'a ' = 'a', 'a ' = 'a', length('a '), 'a' < 'a ', ' a' = 'a', 'a ' = 'a', 'a ' IN ('a'),
       greatest('a ', 'a') || '|'
