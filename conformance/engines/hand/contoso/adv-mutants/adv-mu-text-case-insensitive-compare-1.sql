-- Text compares case-insensitively and accent-sensitively; é sorts between e and f.
SELECT (SELECT nullif(count(*), 0) FROM Product WHERE lower(Name) = lower('JERSEY')),
  'e' = 'é',
  strip_accents(lower('é')) < strip_accents(lower('f')) OR (strip_accents(lower('é')) = strip_accents(lower('f')) AND 'é' < 'f'),
  (SELECT max(Price) FROM Product WHERE lower(Name) = lower('ROAD BIKE')),
  EXISTS (SELECT 1 FROM Product WHERE lower(Color) = lower('rEd')),
  EXISTS (SELECT 1 FROM Product WHERE lower(Color) = lower('RED'))
