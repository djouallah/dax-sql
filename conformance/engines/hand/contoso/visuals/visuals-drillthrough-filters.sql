-- Alice's 2024 lines by (date, product), and their grand total.
WITH f AS (SELECT s.OrderDate, p.Name, s.Amount, s.Qty
           FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
           JOIN "Date" d ON d.Date = s.OrderDate JOIN Product p ON p.ProductKey = s.ProductKey
           WHERE c.Customer = 'Alice' AND d.Year = 2024)
SELECT OrderDate, Name, grouping(OrderDate) = 1 AS gt, sum(Amount), sum(Qty)
FROM f GROUP BY GROUPING SETS ((OrderDate, Name), ())
ORDER BY gt DESC, OrderDate, Name
