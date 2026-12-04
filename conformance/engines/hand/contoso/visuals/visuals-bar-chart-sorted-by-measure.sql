-- Sales Amount per product name (products with sales), by the amount descending.
SELECT p.Name, sum(s.Amount) AS sa
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY p.Name
ORDER BY sa DESC, p.Name
