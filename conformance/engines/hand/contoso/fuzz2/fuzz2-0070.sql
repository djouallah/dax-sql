-- Color and price of Road Bike (the name filter): its best customer's sales, and its sales over all
-- sales (ALLEXCEPT lifts the name, no category filter is there to keep).
WITH g AS (SELECT DISTINCT Color, Price FROM Product WHERE Name IN ('zz-none', 'Road Bike')),
r AS (SELECT g.Color, g.Price,
        (SELECT max(a) FROM (SELECT cu.Customer, sum(s.Amount) AS a FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
            JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
            WHERE p.Name IN ('zz-none', 'Road Bike') AND p.Color = g.Color AND p.Price = g.Price GROUP BY cu.Customer)) AS m0,
        (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
            WHERE p.Name IN ('zz-none', 'Road Bike') AND p.Color = g.Color AND p.Price = g.Price) AS num,
        (SELECT sum(Amount) FROM Sales) AS den
      FROM g)
SELECT Color, Price, m0, CASE WHEN den <> 0 THEN num / den END AS m1 FROM r
WHERE m0 IS NOT NULL OR (den <> 0 AND num IS NOT NULL)
