-- By Product[Brand] (the blank brand: the NULL brand plus Product's blank row, whose name is blank):
-- the brand's distinct names as "<name>" joined by "|" in name order (blank and "" both "<>"),
-- their count, the blank names and the "" names.
WITH p AS (SELECT Brand, Product FROM Product UNION ALL SELECT NULL, NULL),
n AS (SELECT DISTINCT Brand, Product FROM p)
SELECT Brand,
  string_agg('<' || COALESCE(Product, '') || '>', '|' ORDER BY Product COLLATE en_us NULLS FIRST),
  COUNT(*),
  NULLIF(COUNT(*) FILTER (WHERE Product IS NULL), 0),
  NULLIF(COUNT(*) FILTER (WHERE Product = ''), 0)
FROM n
GROUP BY Brand
ORDER BY Brand COLLATE en_us NULLS FIRST
