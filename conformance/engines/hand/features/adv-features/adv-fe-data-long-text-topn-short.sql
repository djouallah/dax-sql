-- TOPN(1) keeps every row tied on the largest text (compared without case, accents second); MAXX of their Id
WITH e AS (SELECT "Id", lower(left("Long Text", 32764)) AS k, strip_accents(lower(left("Long Text", 32764))) AS k0 FROM "Edge" WHERE "Id" IN (2, 7, 9))
SELECT max("Id") AS id FROM e
WHERE k IS NOT DISTINCT FROM (SELECT k FROM e ORDER BY k0 DESC NULLS LAST, k DESC LIMIT 1)
