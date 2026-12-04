-- Products priced over 50; ALLSELECTED(Product) restores those rows; ALL(Product) every product.
WITH sel AS (SELECT * FROM Product WHERE Price > 50)
SELECT p.ProductKey, p.Name, p.Color, p.CategoryKey, p.Price,
       (SELECT count(*) FROM sel), (SELECT count(*) FROM Product),
       (SELECT sum(Amount) FROM Sales WHERE ProductKey IN (SELECT ProductKey FROM sel))
FROM sel p
ORDER BY p.ProductKey
