-- Per color (with the Product blank row): the cities (with their blank row) whose return rate (the
-- color's returns, Customer does not reach Returns, over the city's quantity of the color) rounds
-- above 0; twice the color's quantity plus all targets (Product does not reach CityTarget).
WITH colors AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
     cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
     ret AS (SELECT p.Color, sum(r.ReturnQty) AS rq FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey GROUP BY p.Color),
     cq AS (SELECT p.Color, c.City, sum(s.Qty) AS q FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
              JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY p.Color, c.City),
     colq AS (SELECT p.Color, sum(s.Qty) AS q FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color)
SELECT k.Color,
  (SELECT NULLIF(count(*), 0) FROM cities ci LEFT JOIN cq ON cq.Color = k.Color AND cq.City = ci.City
     LEFT JOIN ret ON ret.Color = k.Color
    WHERE round(CASE WHEN cq.q <> 0 THEN ret.rq / cq.q END, 1) > 0),
  round(coalesce((SELECT q FROM colq WHERE colq.Color = k.Color), 0) * 2 + (SELECT sum(Target) FROM CityTarget), 2)
FROM colors k
