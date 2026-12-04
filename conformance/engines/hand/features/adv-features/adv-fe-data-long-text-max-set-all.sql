-- the stored text is at most 32 764 characters; MAX of text compares without case, accents second
WITH e AS (SELECT left("Long Text", 32764) AS t FROM "Edge" WHERE "Id" IN (1, 2, 3, 4, 5, 6, 7, 8, 9) AND "Long Text" IS NOT NULL)
SELECT coalesce((SELECT length(t) FROM e ORDER BY lower(strip_accents(t)) DESC, lower(t) DESC LIMIT 1), 0) AS len
