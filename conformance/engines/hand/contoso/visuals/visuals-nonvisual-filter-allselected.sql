-- Bikes and Clothing rows; the share's denominator: with NONVISUAL every sale, else the two categories'.
WITH f AS (SELECT c.Category, s.Amount
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey)
SELECT Category, sum(Amount), sum(Amount) / (SELECT sum(Amount) FROM f)
FROM f WHERE Category IN ('Bikes', 'Clothing') GROUP BY Category ORDER BY Category;
WITH f AS (SELECT c.Category, s.Amount
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey)
SELECT Category, sum(Amount), sum(Amount) / (SELECT sum(Amount) FROM f WHERE Category IN ('Bikes', 'Clothing'))
FROM f WHERE Category IN ('Bikes', 'Clothing') GROUP BY Category ORDER BY Category
