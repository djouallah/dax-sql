-- Each customer and city of a sale: average amount (currency, 4 places) over the city's target
-- (currency again), doubled, plus the number of products the customer bought.
WITH g AS (SELECT DISTINCT c.CustomerKey, c.Customer, c.City FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey),
x AS (SELECT g.*, (SELECT sum(t.Target) FROM CityTarget t WHERE t.City = g.City) AS tt FROM g)
SELECT x.Customer, x.City,
       coalesce(round(CASE WHEN coalesce(x.tt, 0) > 1 THEN round((SELECT avg(s.Amount) FROM Sales s WHERE s.CustomerKey = x.CustomerKey), 4)
                           ELSE (SELECT max(ReturnQty) FROM Returns) END / nullif(coalesce(x.tt, 0), 0), 4), 0) * 2
       + coalesce(round((SELECT count(*) FROM (SELECT s.ProductKey FROM Sales s WHERE s.CustomerKey = x.CustomerKey
                                               GROUP BY s.ProductKey HAVING sum(s.Amount) > 0)), 1), 0)
FROM x
