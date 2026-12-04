WITH f AS (SELECT c.Category, p.Name, s.Amount
           FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
           LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey)
SELECT Category, Name, sum(Amount) AS s,
       GROUPING(Name) = 1 AS byName, GROUPING(Category) = 1 AS byCategory
FROM f GROUP BY ROLLUP (Category, Name)
