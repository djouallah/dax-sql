-- Per category and product name: the name's sales over its category's.
WITH x AS (SELECT c.Category, p.Name, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
           LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey)
SELECT Category, Name, sum(Amount) / (SELECT sum(Amount) FROM x y WHERE y.Category IS NOT DISTINCT FROM x.Category)
FROM x GROUP BY Category, Name
