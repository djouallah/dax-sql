-- Per color (with Product's blank row): plain, the color does not reach CityTarget (the total);
-- with Sales filtering Customer both ways, the targets of its buyers' cities.
WITH k AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
r AS (SELECT p.Color, s.Amount, c.City FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey),
m AS (
  SELECT k.Color,
    (SELECT SUM(Target) FROM CityTarget) AS plain,
    (SELECT SUM(Target) FROM CityTarget t WHERE t.City IN (SELECT City FROM r WHERE r.Color IS NOT DISTINCT FROM k.Color)) AS both_,
    (SELECT SUM(Amount) FROM r WHERE r.Color IS NOT DISTINCT FROM k.Color) AS amt
  FROM k)
SELECT * FROM m WHERE COALESCE(plain, both_, amt) IS NOT NULL ORDER BY Color NULLS FIRST
