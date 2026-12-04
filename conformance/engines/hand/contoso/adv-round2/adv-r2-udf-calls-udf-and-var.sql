-- Per category (with its blank row): tax = S*1.2 - S; ratio = DIVIDE(S*1.2 - S, Q*1.2).
-- The tax is a fixed-decimal (Amount) value: the ratio keeps four decimals.
WITH cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
     a AS (SELECT c.Category, sum(s.Amount) AS s, sum(s.Qty) AS q
           FROM cats c LEFT JOIN Product p ON p.CategoryKey = c.CategoryKey
           LEFT JOIN Sales s ON s.ProductKey = p.ProductKey GROUP BY c.Category)
SELECT Category, s * 1.2 - s AS tax,
       CASE WHEN coalesce(q, 0) * 1.2 = 0 THEN NULL ELSE round((coalesce(s, 0) * 1.2 - coalesce(s, 0)) / (q * 1.2), 4) END AS ratio
FROM a WHERE s IS NOT NULL OR q IS NOT NULL
ORDER BY Category NULLS FIRST
