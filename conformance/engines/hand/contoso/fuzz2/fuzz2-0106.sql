-- Months other than 2, the name "Jersey". Per category: red sales (the test is never blank); red sales kept.
WITH g AS (SELECT DISTINCT Category FROM Category UNION SELECT NULL),
sf AS (SELECT s.*, p.Name, p.Color, p.Price, c.Category, d.Month FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
       JOIN Category c ON c.CategoryKey = p.CategoryKey JOIN "Date" d ON d."Date" = s.OrderDate
       WHERE d.Month <> 2 AND p.Name IN ('Jersey')),
v AS (
  SELECT g.Category,
         (SELECT sum(Qty * Price) FROM sf WHERE sf.Category = g.Category) AS lv,
         (SELECT count(DISTINCT Customer) FROM Customer) AS dc,
         (SELECT sum(Amount) FROM sf WHERE sf.Category = g.Category AND sf.Color = 'Red') AS red
  FROM g),
r AS (SELECT Category, CASE WHEN lv - coalesce(dc, 0) IS NULL AND lv IS NULL AND dc IS NULL THEN 0 ELSE red END AS m0, red AS m1 FROM v)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
