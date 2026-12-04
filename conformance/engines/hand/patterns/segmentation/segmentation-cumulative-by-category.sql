-- 2024, per category and month: the category's sales up to the month's last date.
WITH m AS (SELECT Month, max(Date) AS last FROM "Date" WHERE Year = 2024 GROUP BY ALL),
c AS (SELECT Category FROM Category UNION ALL SELECT NULL),
r AS (
  SELECT c.Category, m.Month,
         (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
            JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
            JOIN Category k ON k.CategoryKey = sc.CategoryKey
          WHERE k.Category IS NOT DISTINCT FROM c.Category AND d.Date <= m.last) AS cum
  FROM c, m)
SELECT * FROM r WHERE cum IS NOT NULL ORDER BY Category, Month
