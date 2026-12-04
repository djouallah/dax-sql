-- Each color (blank row too): Target Total and MIN(Sales[Qty]) are unfiltered (no transition), so
-- the color's line value when both hold; the larger of the color's products sold and all returns.
WITH c AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
cond AS (SELECT coalesce((SELECT sum(Target) FROM CityTarget), 0) > 0 AND (SELECT min(Qty) FROM Sales) IS NOT NULL AS ok)
SELECT c.Color,
  CASE WHEN cond.ok THEN (SELECT sum(s.Qty * p.Price) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Color IS NOT DISTINCT FROM c.Color)
       ELSE (SELECT sum(ReturnQty) FROM Returns) END,
  greatest(coalesce((SELECT nullif(count(*), 0) FROM Product p WHERE p.Color IS NOT DISTINCT FROM c.Color
             AND (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey) > 0), 0),
           (SELECT count(*) FROM Returns))
FROM c, cond
