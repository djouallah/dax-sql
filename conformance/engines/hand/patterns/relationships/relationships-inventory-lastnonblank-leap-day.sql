-- Accessories: each product's last inventory date on or before 2024-02-29, its stock then, and its first date after.
WITH p AS (SELECT DISTINCT p.Product FROM Product p JOIN Subcategory sc USING (SubcategoryKey) JOIN Category c USING (CategoryKey)
           WHERE c.Category = 'Accessories'),
i AS (SELECT p.Product, i.Date, i."On Hand" FROM Inventory i JOIN Product p USING (ProductKey)),
r AS (SELECT p.Product,
        (SELECT max(Date) FROM i WHERE i.Product = p.Product AND Date <= DATE '2024-02-29') AS l,
        (SELECT min(Date) FROM i WHERE i.Product = p.Product AND Date > DATE '2024-02-29') AS f
      FROM p)
SELECT Product, l, (SELECT sum("On Hand") FROM i WHERE i.Product = r.Product AND i.Date = r.l), f
FROM r ORDER BY Product
