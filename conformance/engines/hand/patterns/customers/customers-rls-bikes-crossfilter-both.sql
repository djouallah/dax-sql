-- Bikes role: customer rows by country (not reached by the role), the same with Sales filtering
-- Customer (the role is no filter on Sales), and buyers of bikes.
WITH s AS (
  SELECT s.* FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category = 'Bikes'),
b AS (SELECT DISTINCT CustomerKey FROM s)
SELECT c.Country, count(*), count(*), nullif(count(b.CustomerKey), 0)
FROM Customer c LEFT JOIN b ON b.CustomerKey = c.CustomerKey
GROUP BY ALL
ORDER BY c.Country
