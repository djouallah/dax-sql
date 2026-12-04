-- In 2024: the top 2 products by Sales Amount (ties kept), their amount and quantity.
WITH s AS (SELECT p.Name, sum(s.Amount) AS sa, sum(s.Qty) AS q
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d.Date = s.OrderDate
           WHERE d.Year = 2024 GROUP BY p.Name),
     r AS (SELECT *, rank() OVER (ORDER BY sa DESC) AS rk FROM s)
SELECT Name, sa, q FROM r WHERE rk <= 2
ORDER BY sa DESC, Name
