-- Color x Title (each with its table's blank row). [Basket Bike Attach %] = orders of the color and
-- title that are among the title's orders holding a Bikes line, over the orders of the color and title.
WITH s AS (
  SELECT s."Order Number" AS ord, p.Color, e.Title, c.Category
  FROM Sales s
  JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  JOIN Employee e ON e.EmployeeKey = s.EmployeeKey
),
colors AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
titles AS (SELECT DISTINCT Title FROM Employee UNION ALL SELECT NULL),
bike AS (SELECT DISTINCT Title, ord FROM s WHERE Category = 'Bikes'),
agg AS (
  SELECT s.Color, s.Title, count(DISTINCT s.ord) AS orders,
    count(DISTINCT CASE WHEN b.ord IS NOT NULL THEN s.ord END) AS bike_orders
  FROM s LEFT JOIN bike b ON b.Title = s.Title AND b.ord = s.ord
  GROUP BY s.Color, s.Title
)
SELECT c.Color, t.Title,
  CASE WHEN a.orders > 0 THEN nullif(a.bike_orders, 0) / a.orders END AS m0
FROM colors c CROSS JOIN titles t
LEFT JOIN agg a ON a.Color = c.Color AND a.Title = t.Title
