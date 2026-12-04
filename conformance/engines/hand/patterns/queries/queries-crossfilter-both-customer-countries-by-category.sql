-- By category in 2024, the customers of the category's 2024 sales (the filter crosses back from
-- Sales to Customer): their countries (VALUES, DISTINCTCOUNT, the list), rows and keys.
WITH s AS (SELECT c.Category, x.CustomerKey, x.Quantity * x."Net Price" AS a
           FROM Sales x JOIN "Date" d ON d.Date = x."Order Date" JOIN Product p ON p.ProductKey = x.ProductKey
           JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
           WHERE d.Year = 2024),
cu AS (SELECT DISTINCT s.Category, cu.CustomerKey, cu.Country FROM s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey),
g AS (
  SELECT c.Category,
    (SELECT sum(a) FROM s WHERE s.Category = c.Category) AS sales,
    (SELECT nullif(count(DISTINCT Country), 0) FROM cu WHERE cu.Category = c.Category) AS vals,
    (SELECT nullif(count(DISTINCT Country), 0) FROM cu WHERE cu.Category = c.Category) AS dist,
    (SELECT nullif(count(*), 0) FROM cu WHERE cu.Category = c.Category) AS nrows,
    (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM cu WHERE cu.Category = c.Category) AS nkeys,
    (SELECT string_agg(Country, '|' ORDER BY Country) FROM (SELECT DISTINCT Country FROM cu WHERE cu.Category = c.Category)) AS countries
  FROM (SELECT DISTINCT Category FROM Category) c)
SELECT * FROM g
WHERE sales IS NOT NULL OR vals IS NOT NULL OR dist IS NOT NULL OR nrows IS NOT NULL OR nkeys IS NOT NULL OR countries IS NOT NULL
ORDER BY Category
