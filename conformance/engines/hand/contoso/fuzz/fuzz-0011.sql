-- The product name with the largest rounded sales.
WITH r AS (SELECT p.Name, round(sum(s.Amount), 0) AS m0 FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name)
SELECT Name, m0 FROM r QUALIFY rank() OVER (ORDER BY m0 DESC) <= 1
