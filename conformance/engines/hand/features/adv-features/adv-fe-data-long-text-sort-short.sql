-- SUMMARIZECOLUMNS by the (stored, at most 32 764 characters) text, MAX of Id, sorted without case, accents second
SELECT left("Long Text", 32764) AS t, max("Id") AS id
FROM "Edge" WHERE "Id" IN (2, 7, 9)
GROUP BY t
ORDER BY lower(strip_accents(t)), lower(t)
