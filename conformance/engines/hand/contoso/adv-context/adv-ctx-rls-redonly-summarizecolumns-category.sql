-- Role RedOnly: Product holds the red products; Sales their rows.
WITH p AS (SELECT * FROM Product WHERE Color = 'Red'),
f AS (SELECT s.Amount, p.CategoryKey FROM Sales s JOIN p ON p.ProductKey = s.ProductKey),
g AS (SELECT c.Category,
        (SELECT count(*) FROM p WHERE p.CategoryKey = c.CategoryKey) AS n,
        (SELECT sum(Amount) FROM f WHERE f.CategoryKey = c.CategoryKey) AS sales,
        (SELECT avg(Price) FROM p WHERE p.CategoryKey = c.CategoryKey) AS price
      FROM Category c)
SELECT Category, nullif(n, 0), sales, price FROM g WHERE n > 0 OR sales IS NOT NULL OR price IS NOT NULL
ORDER BY Category
