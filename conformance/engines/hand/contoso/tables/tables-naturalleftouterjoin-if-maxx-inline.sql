-- Per category its products' largest name, joined to the products' names.
WITH l AS (SELECT (SELECT max(p.Name) FROM Product p WHERE p.CategoryKey = c.CategoryKey) AS Name FROM Category c)
SELECT l.Name FROM l LEFT JOIN (SELECT Name FROM Product) r ON r.Name = l.Name
