-- the stored text is at most 32 764 characters (longer values are cut there)
SELECT left("Long Text", 32764) AS t, COUNT(*) AS "rows", MAX("Id") AS id
FROM "Edge" WHERE "Id" IN (3) GROUP BY ALL ORDER BY id
