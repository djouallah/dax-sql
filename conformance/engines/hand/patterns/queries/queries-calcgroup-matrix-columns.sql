-- At June 2024, by category and total: Current (the month), YTD (2024-01-01 to 2024-06-30) and MAT
-- (the year back from 2024-06-30: 2023-07-01 to 2024-06-30).
WITH ti(name, ord) AS (VALUES ('Current', 0), ('YTD', 4), ('MAT', 5)),
s AS (SELECT c.Category, d.Date, x.Quantity * x."Net Price" AS amt
      FROM Sales x JOIN "Date" d ON d.Date = x."Order Date" JOIN Product p ON p.ProductKey = x.ProductKey
      JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey),
win AS (SELECT name, ord,
          CASE name WHEN 'Current' THEN DATE '2024-06-01' WHEN 'YTD' THEN DATE '2024-01-01' ELSE DATE '2023-07-01' END AS lo,
          DATE '2024-06-30' AS hi FROM ti
        WHERE (SELECT max(Date) FROM "Date" WHERE YearMonth = 202406) = DATE '2024-06-30'),
cats AS (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL),
g AS (
  SELECT cats.Category, false AS tot, win.name, win.ord,
    (SELECT sum(amt) FROM s WHERE s.Category IS NOT DISTINCT FROM cats.Category AND s.Date BETWEEN win.lo AND win.hi) AS v
  FROM cats, win
  UNION ALL
  SELECT NULL, true, win.name, win.ord, (SELECT sum(amt) FROM s WHERE s.Date BETWEEN win.lo AND win.hi) FROM win)
SELECT Category, name, ord, tot, v FROM g WHERE v IS NOT NULL
ORDER BY tot DESC, Category, ord
