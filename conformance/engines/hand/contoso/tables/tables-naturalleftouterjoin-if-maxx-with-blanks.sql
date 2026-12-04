-- Per category, if its sales pass 1000, its products' largest name (else blank), joined to the products' names.
WITH l AS (SELECT CASE WHEN coalesce((SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.CategoryKey = c.CategoryKey), 0) > 1000
                       THEN (SELECT max(p.Name) FROM Product p WHERE p.CategoryKey = c.CategoryKey) END AS Name FROM Category c)
SELECT l.Name FROM l LEFT JOIN (SELECT Name FROM Product) r ON r.Name = l.Name
