-- SUMMARIZECOLUMNS of Price and Category: every pair (blank rows included), m1 never blank. m0 under
-- ALLSELECTED(Product) (the expanded table: Category too) and ALLSELECTED(Date): the whole model's sales amount vs
-- MIN(Returns[ReturnQty]); m1: 0 when no line value, else the length of the names joined.
WITH prices AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
cats AS (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL),
pk AS (SELECT p.*, k.Category FROM Product p LEFT JOIN Category k ON k.CategoryKey = p.CategoryKey),
g AS (SELECT
  CASE WHEN (SELECT count(*) FROM Sales) > 0 THEN (SELECT sum(Amount) FROM Sales) END AS sw,
  (SELECT min(ReturnQty) FROM Returns) AS mr)
SELECT pr.Price, c.Category, greatest(g.sw, g.mr),
  CASE WHEN (SELECT sum(s.Qty * p.Price) FROM Sales s JOIN pk p ON p.ProductKey = s.ProductKey
             WHERE p.Price IS NOT DISTINCT FROM pr.Price AND p.Category IS NOT DISTINCT FROM c.Category) IS NULL THEN 0
       ELSE (SELECT length(string_agg(n.Name, ',')) FROM (SELECT DISTINCT Name FROM pk p
             WHERE p.Price IS NOT DISTINCT FROM pr.Price AND p.Category IS NOT DISTINCT FROM c.Category) n) END
FROM prices pr, cats c, g
