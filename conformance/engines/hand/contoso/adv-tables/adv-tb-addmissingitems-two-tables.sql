-- ADDMISSINGITEMS(Product[Color], 'Date'[Year], t, ...): every color and year pair (Product and Date are
-- on the one side of relationships, so each has its blank row), with t's sales where t has the pair
-- (color and year pairs whose sales are over 500), blank elsewhere.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     years AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
     s AS (SELECT p.Color, d.Year, sum(f.Amount) AS s
           FROM Sales f JOIN Product p ON p.ProductKey = f.ProductKey JOIN "Date" d ON d.Date = f.OrderDate
           GROUP BY p.Color, d.Year HAVING sum(f.Amount) > 500)
SELECT c.Color, y.Year, s.s
FROM colors c CROSS JOIN years y
LEFT JOIN s ON s.Color IS NOT DISTINCT FROM c.Color AND s.Year IS NOT DISTINCT FROM y.Year
ORDER BY c.Color NULLS FIRST, y.Year NULLS FIRST
