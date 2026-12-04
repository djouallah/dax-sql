-- the stored text is at most 32 764 characters (longer values are cut there)
WITH e AS (SELECT "Id", left("Long Text", 32764) AS t FROM "Edge")
SELECT "Id",
  CASE WHEN strpos(lower(t), 'tenthousa') > 0 THEN strpos(lower(t), 'tenthousa') ELSE -1 END AS search,
  CASE WHEN strpos(t, 'FORTYK') > 0 THEN strpos(t, 'FORTYK') ELSE -1 END AS find,
  substring(t, 9985, 20) AS mid,
  length(replace(t, '0', '')) AS substituted_len
FROM e WHERE length(COALESCE(t, '')) > 1000 ORDER BY "Id"
