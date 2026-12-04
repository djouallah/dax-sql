WITH f AS (SELECT c.Category, d.Year, s.Amount FROM Sales s
           LEFT JOIN Product p ON p.ProductKey = s.ProductKey
           LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey
           LEFT JOIN "Date" d ON d."Date" = s.OrderDate),
g AS (SELECT Category, GROUPING(Category) = 1 AS ct, Year, GROUPING(Year) = 1 AS yt, sum(Amount) AS s
      FROM f GROUP BY CUBE (Category, Year))
SELECT Category, Year, ct, yt, s FROM g WHERE s IS NOT NULL
