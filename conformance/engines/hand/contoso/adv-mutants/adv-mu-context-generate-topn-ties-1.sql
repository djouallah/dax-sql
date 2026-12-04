-- Per category (blank row too), the customers (blank row too) ranked by quantity, ties at the cut kept.
WITH cats AS (SELECT Category, CategoryKey FROM Category UNION ALL SELECT NULL, NULL),
cus AS (SELECT Customer, CustomerKey FROM Customer UNION ALL SELECT NULL, NULL),
g AS (SELECT c.Category, u.Customer,
        (SELECT sum(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
          WHERE p.CategoryKey IS NOT DISTINCT FROM c.CategoryKey AND s.CustomerKey IS NOT DISTINCT FROM u.CustomerKey) AS q
      FROM cats c, cus u),
r AS (SELECT *, rank() OVER (PARTITION BY Category ORDER BY q DESC NULLS LAST) AS rk FROM g)
SELECT Category, Customer FROM r WHERE rk <= 2 ORDER BY Category NULLS FIRST, Customer NULLS FIRST
