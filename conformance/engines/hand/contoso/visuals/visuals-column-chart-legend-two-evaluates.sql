-- Core: (Year, Category) with sales. First the categories, then per year each category's index (0-based) and amount.
SELECT DISTINCT c.Category
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
ORDER BY c.Category;
WITH core AS (SELECT d.Year, c.Category, sum(s.Amount) AS sa
              FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate
              JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
              GROUP BY d.Year, c.Category),
     sec AS (SELECT Category, row_number() OVER (ORDER BY Category) - 1 AS ix FROM (SELECT DISTINCT Category FROM core))
SELECT k.Year, k.sa, sec.ix
FROM core k JOIN sec ON sec.Category = k.Category
ORDER BY k.Year, sec.ix
