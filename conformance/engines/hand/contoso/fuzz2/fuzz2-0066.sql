-- The price with the largest sales.
WITH r AS (SELECT p.Price, sum(s.Amount) AS m0 FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Price)
SELECT Price, m0 FROM r QUALIFY rank() OVER (ORDER BY m0 DESC) <= 1
