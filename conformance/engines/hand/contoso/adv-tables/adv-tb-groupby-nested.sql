WITH cc AS (SELECT c.City, p.Color, sum(s.Amount) AS s
            FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey
            GROUP BY c.City, p.Color)
SELECT City, max(s), count(s) FROM cc GROUP BY City
ORDER BY City
