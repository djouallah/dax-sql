-- Sales of products priced above the largest year / 100 (twice), and above 50 (no city filter).
WITH x AS (SELECT p.Price, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey),
     y AS (SELECT max(Year) / 100 AS m FROM "Date")
SELECT (SELECT sum(Amount) FROM x, y WHERE Price > m), (SELECT sum(Amount) FROM x, y WHERE Price > m),
       (SELECT sum(Amount) FROM x WHERE Price > 50)
