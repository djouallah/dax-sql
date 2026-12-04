-- EXACT compares the texts exactly (case-sensitive, code unit by code unit; no normalization); a number as its text, a blank as ''.
SELECT 'a' = 'A', 'a ' = 'a', CAST(1 AS VARCHAR) = '1', coalesce(CAST(NULL AS VARCHAR), '') = '', chr(233) = chr(233),
  'ß' = 'ss', chr(233) = 'e' || chr(769), CAST(1.50::DOUBLE AS VARCHAR) = '1.5'
