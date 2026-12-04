-- the stored text is at most 32 764 characters (longer values are cut there); LEN of a blank is blank
WITH e AS (SELECT "Id", left("Long Text", 32764) AS t FROM "Edge")
SELECT
  length(repeat('abcdefghij', 4000)) AS rept_40000,
  length(repeat('x', 100000)) AS rept_100000,
  length(COALESCE((SELECT MAX(t) FROM e WHERE "Id" = 1), '') || COALESCE((SELECT MAX(t) FROM e WHERE "Id" = 8), '')) AS concat_two,
  (SELECT SUM(length(COALESCE(t, ''))) FROM e) AS concatx_all,
  (SELECT string_agg(COALESCE(length(t)::VARCHAR, ''), ',' ORDER BY "Id") FROM e) AS concatx_ids
