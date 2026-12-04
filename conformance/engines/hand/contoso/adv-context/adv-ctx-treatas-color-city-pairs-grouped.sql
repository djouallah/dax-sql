WITH pairs(Color, City) AS (VALUES ('Red', 'Paris'), ('Black', 'London'), ('Blue', 'Berlin')),
f AS (SELECT s.Amount, p.Color, c.City FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
      LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey),
g AS (SELECT x.Color, x.City,
        (SELECT sum(Amount) FROM f WHERE f.Color = x.Color AND f.City = x.City) AS sales,
        (SELECT nullif(count(*), 0) FROM f WHERE f.Color = x.Color AND f.City = x.City) AS orders
      FROM pairs x
      WHERE x.Color IN (SELECT Color FROM Product) AND x.City IN (SELECT City FROM Customer))
SELECT * FROM g WHERE sales IS NOT NULL OR orders IS NOT NULL ORDER BY Color, City
