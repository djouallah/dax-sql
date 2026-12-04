-- Categories Accessories and Clothing by the names of prices 20 and 1000 (the category filter does not
-- narrow the names): 0 when no sales else the largest sale; m1 counts months with over 10 orders.
WITH k AS (SELECT DISTINCT Category FROM Category WHERE Category IN ('Accessories', 'Clothing')),
     n AS (SELECT DISTINCT Name FROM Product WHERE Price IN (20, 1000)),
     r AS (SELECT k.Category, n.Name,
             (SELECT max(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
                JOIN Category g ON g.CategoryKey = p.CategoryKey
               WHERE g.Category = k.Category AND p.Name = n.Name AND p.Price IN (20, 1000)) AS mx,
             (SELECT NULLIF(count(*), 0) FROM (
                SELECT d.Month FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
                  JOIN Category g ON g.CategoryKey = p.CategoryKey JOIN "Date" d ON d."Date" = s.OrderDate
                 WHERE g.Category = k.Category AND p.Name = n.Name AND p.Price IN (20, 1000)
                 GROUP BY d.Month HAVING count(*) > 10)) AS m1
           FROM k, n)
SELECT Category, Name, coalesce(mx, 0) AS m0, m1 FROM r
