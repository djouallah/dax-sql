-- By color: the best customer's sales and the best city's sales.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
j AS (SELECT p.Color, c.Customer, c.City, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey),
bc AS (SELECT Color, max(v) AS v FROM (SELECT Color, Customer, sum(Amount) AS v FROM j GROUP BY ALL) GROUP BY Color),
bt AS (SELECT Color, max(v) AS v FROM (SELECT Color, City, sum(Amount) AS v FROM j GROUP BY ALL) GROUP BY Color)
SELECT co.Color, bc.v, bt.v FROM colors co LEFT JOIN bc ON bc.Color IS NOT DISTINCT FROM co.Color LEFT JOIN bt ON bt.Color IS NOT DISTINCT FROM co.Color
WHERE bc.v IS NOT NULL OR bt.v IS NOT NULL ORDER BY co.Color NULLS FIRST
