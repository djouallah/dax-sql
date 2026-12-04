-- By category: sales, and the sum over customers of their largest order's sales in the category.
WITH s AS (
  SELECT sc.CategoryKey, s.CustomerKey, s."Order Number" AS o, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey),
ord AS (SELECT CategoryKey, CustomerKey, o, SUM(amt) AS amt FROM s GROUP BY ALL),
big AS (SELECT CategoryKey, CustomerKey, MAX(amt) AS amt FROM ord GROUP BY ALL),
c AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
m AS (
  SELECT c.Category,
    (SELECT SUM(amt) FROM s WHERE s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey) AS sales,
    (SELECT SUM(amt) FROM big WHERE big.CategoryKey IS NOT DISTINCT FROM c.CategoryKey) AS lg
  FROM c)
SELECT * FROM m WHERE sales IS NOT NULL OR lg IS NOT NULL
