-- Per product (the table: no blank row): text functions on the name. Text functions of a blank
-- are blank (LEN too), a blank concatenates as ""; TRIM drops leading and trailing spaces and
-- collapses inner runs of spaces to one; FIND is case- and accent-sensitive, 0 when not found.
WITH p AS (SELECT ProductKey, Product, trim(regexp_replace(Product, ' +', ' ', 'g'), ' ') AS t FROM Product)
SELECT ProductKey, Product,
  length(Product),
  '[' || COALESCE(t, '') || ']',
  length(t),
  left(Product, 2),
  right(Product, 2),
  substring(Product, 2, 3),
  CASE WHEN length(Product) > 0 THEN unicode(Product) END,
  replace(Product, ' ', '_'),
  strpos(COALESCE(Product, ''), 'é')
FROM p
ORDER BY ProductKey
