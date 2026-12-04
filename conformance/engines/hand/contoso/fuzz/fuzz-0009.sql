-- Each city (the blank row's included): its line value less its target (the test is never blank: all returns).
WITH c AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
lv AS (SELECT cu.City, sum(s.Qty * p.Price) AS v FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
       JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY cu.City),
tt AS (SELECT City, sum(Target) AS t FROM CityTarget GROUP BY City)
SELECT c.City,
       CASE WHEN greatest((SELECT sum(ReturnQty) FROM Returns), NULL) IS NULL THEN 0
            WHEN lv.v IS NULL AND tt.t IS NULL THEN NULL
            ELSE coalesce(lv.v, 0) - abs(coalesce(tt.t, 0)) END
FROM c LEFT JOIN lv ON lv.City = c.City LEFT JOIN tt ON tt.City = c.City
