-- Role Paris: customers of Paris only (and their sales). Per category (blank row too) x customer:
-- the orders between 2024-02-14 and 2024-04-26.
WITH cu AS (SELECT * FROM Customer WHERE City = 'Paris'),
cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
r AS (SELECT ca.Category, cu.Customer,
  (SELECT nullif(count(*), 0) FROM Sales s JOIN Product p USING (ProductKey)
    WHERE s.CustomerKey IN (SELECT CustomerKey FROM cu x WHERE x.Customer = cu.Customer)
      AND p.CategoryKey IS NOT DISTINCT FROM ca.CategoryKey
      AND s.OrderDate BETWEEN DATE '2024-02-14' AND DATE '2024-04-26') AS m0
  FROM cats ca, (SELECT DISTINCT Customer FROM cu) cu)
SELECT * FROM r WHERE m0 IS NOT NULL
