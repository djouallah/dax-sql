-- By color (with the blank row) under City = Paris.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     sc AS (SELECT p.Color, c.City, s.Amount FROM Sales s JOIN Product p USING (ProductKey) JOIN Customer c USING (CustomerKey)),
     r AS (SELECT co.Color,
       (SELECT sum(Amount) FROM sc WHERE sc.Color IS NOT DISTINCT FROM co.Color AND sc.City = 'Paris') AS a,
       (SELECT sum(Amount) FROM sc WHERE sc.City = 'Paris') AS b,
       (SELECT sum(Amount) FROM sc WHERE sc.Color IS NOT DISTINCT FROM co.Color) AS c,
       (SELECT sum(Amount) FROM sc WHERE sc.Color IS NOT DISTINCT FROM co.Color AND sc.City = 'Paris') AS d
     FROM colors co)
SELECT * FROM r WHERE coalesce(a, b, c, d) IS NOT NULL
ORDER BY Color NULLS FIRST
