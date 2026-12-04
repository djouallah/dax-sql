-- Colors with Product's blank row; text compared without regard to case, blank as ''.
WITH c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL)
SELECT a.Color,
  (SELECT nullif(count(*), 0) FROM c b WHERE lower(coalesce(b.Color, '')) <= lower(coalesce(a.Color, ''))),
  (SELECT nullif(count(*), 0) FROM c b WHERE lower(upper(coalesce(b.Color, ''))) = lower(coalesce(a.Color, '')))
FROM c a ORDER BY lower(coalesce(a.Color, ''))
