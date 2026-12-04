SELECT left("Long Text", 32764) AS t, COUNT(*) AS "rows", MAX("Id") AS id
FROM "Edge" WHERE "Id" IN (2, 7, 9) GROUP BY ALL ORDER BY id
