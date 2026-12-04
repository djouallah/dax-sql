-- 2023's months with Bikes + Components sales and their running total from the first selected month.
WITH months AS (
  SELECT DISTINCT YearMonth FROM "Date" WHERE Year = 2023
), s AS (
  SELECT d.YearMonth, sum(s.Quantity * s."Net Price") AS amt
  FROM Sales s
  JOIN "Date" d ON d.Date = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year = 2023 AND c.Category IN ('Bikes', 'Components')
  GROUP BY d.YearMonth
), r AS (
  SELECT m.YearMonth, s.amt,
         sum(s.amt) OVER (ORDER BY m.YearMonth ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running
  FROM months m LEFT JOIN s ON s.YearMonth = m.YearMonth
)
SELECT YearMonth, amt, running FROM r
WHERE amt IS NOT NULL OR running IS NOT NULL
ORDER BY YearMonth
