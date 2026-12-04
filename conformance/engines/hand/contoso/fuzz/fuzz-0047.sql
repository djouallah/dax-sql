-- Per city, year and color (of Jersey and Cap, the names kept): the larger of the year's largest
-- return (returns do not reach Customer) and the city's sales over the returns.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
     years AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
     colors AS (SELECT DISTINCT Color FROM Product WHERE Name IN ('Jersey', 'Cap')),
     r AS (
  SELECT c.City, y."Year", k.Color,
    (SELECT max(r.ReturnQty) FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey JOIN "Date" d ON d."Date" = r."Date"
      WHERE p.Name IN ('Jersey', 'Cap') AND p.Color = k.Color AND d."Year" = y."Year") AS a,
    (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate
       JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
      WHERE p.Name IN ('Jersey', 'Cap') AND p.Color = k.Color AND d."Year" = y."Year" AND cu.City = c.City) AS num,
    (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey JOIN "Date" d ON d."Date" = r."Date"
      WHERE p.Name IN ('Jersey', 'Cap') AND p.Color = k.Color AND d."Year" = y."Year") AS den
  FROM cities c, years y, colors k)
SELECT City, "Year", Color, greatest(a, CASE WHEN den <> 0 THEN num / den END) AS m0
FROM r WHERE greatest(a, CASE WHEN den <> 0 THEN num / den END) IS NOT NULL
