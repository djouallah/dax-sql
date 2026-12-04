-- Role Paris: per product name, its Paris sales, share of all (Paris) sales, share of its
-- category's: ALLEXCEPT keeps a Category filter, and there is none, so all (Paris) sales.
WITH ps AS (SELECT s.Amount, p.Name FROM Sales s
            JOIN Customer c ON c.CustomerKey = s.CustomerKey AND c.City = 'Paris'
            LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
g AS (SELECT n.Name,
        (SELECT sum(Amount) FROM ps WHERE ps.Name = n.Name) AS sales,
        (SELECT sum(Amount) FROM ps) AS total
      FROM (SELECT DISTINCT Name FROM Product) n)
SELECT Name, sales, sales / nullif(total, 0), sales / nullif(total, 0) FROM g WHERE sales IS NOT NULL
ORDER BY Name
