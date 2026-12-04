-- Per year and category: buyers whose first order in the category is in the year or later, and all buyers.
WITH x AS (
  SELECT d.Year, cat.Category, s.CustomerKey, s."Order Date" AS od
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey),
f AS (SELECT Category, CustomerKey, min(od) AS first FROM x GROUP BY ALL),
yl AS (SELECT Year, min(Date) AS lo FROM "Date" GROUP BY ALL)
SELECT x.Year, x.Category,
       nullif(count(DISTINCT x.CustomerKey) FILTER (WHERE f.first >= yl.lo), 0),
       count(DISTINCT x.CustomerKey)
FROM x JOIN f ON f.Category = x.Category AND f.CustomerKey = x.CustomerKey JOIN yl ON yl.Year = x.Year
GROUP BY x.Year, x.Category ORDER BY x.Year, x.Category
