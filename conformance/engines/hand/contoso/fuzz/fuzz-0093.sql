-- Per name, customer and category: the filter Customer <> "Alice" replaces the customer's own, so
-- every customer (blank row too) gets the sales of the name and category by all customers but Alice;
-- the customer is then no longer in scope (several values), so the plain sum.
WITH n AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
     c AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
     k AS (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL),
     v AS (SELECT n.Name, k.Category,
             (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
                JOIN Category g ON g.CategoryKey = p.CategoryKey JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
               WHERE p.Name IS NOT DISTINCT FROM n.Name AND g.Category IS NOT DISTINCT FROM k.Category
                 AND cu.Customer <> 'Alice') AS m0
           FROM n, k)
SELECT v.Name, c.Customer, v.Category, v.m0 FROM v, c WHERE v.m0 IS NOT NULL
