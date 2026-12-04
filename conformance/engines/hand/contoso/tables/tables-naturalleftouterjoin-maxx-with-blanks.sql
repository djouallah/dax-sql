-- Per category its products' (price over 500) largest name, joined to the products' names.
WITH l AS (SELECT (SELECT max(p.Name) FROM Product p WHERE p.CategoryKey = c.CategoryKey AND p.Price > 500) AS Name FROM Category c)
SELECT l.Name FROM l LEFT JOIN (SELECT Name FROM Product) r ON r.Name = l.Name
