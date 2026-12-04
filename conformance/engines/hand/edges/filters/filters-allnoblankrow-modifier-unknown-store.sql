-- Under Store[StoreKey] = "PAR-01": ALL as a modifier removes Store's filter (every line),
-- ALLNOBLANKROW (of the table or its key) also hides the blank row (the lines of keys no store has); a FILTER over ALL(Store) keeps the blank row (the lines of keys no store has), one over
-- ALLNOBLANKROW(Store) drops them; Store counts with and without its blank row
WITH s AS (SELECT s.StoreKey, s.StoreKey IN (SELECT StoreKey FROM Store) AS known FROM Sales AS s)
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE StoreKey = 'PAR-01'),
  (SELECT COUNT(*) FROM s),
  (SELECT COUNT(*) FROM s WHERE known),
  (SELECT COUNT(*) FROM s WHERE known),
  (SELECT COUNT(*) FROM s),
  (SELECT COUNT(*) FROM s WHERE known),
  (SELECT COUNT(*) + 1 FROM Store),
  (SELECT COUNT(*) FROM Store),
  (SELECT COUNT(DISTINCT StoreKey) + 1 FROM Store)
