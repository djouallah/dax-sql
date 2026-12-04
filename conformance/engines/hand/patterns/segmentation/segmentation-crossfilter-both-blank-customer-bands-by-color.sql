-- 2024 by product colour (lines of unknown products under Product's blank row): with Sales filtering
-- Customer both ways, the customers reached (a line whose customer is unknown reaches Customer's blank
-- row, which VALUES and CONCATENATEX see, COUNTROWS(Customer) and DISTINCTCOUNT do not), their countries,
-- and customers by band of their sales in the colour (a blank band is not "Low").
WITH l AS (SELECT p.Color, c.CustomerKey AS ck, c.Country, s.Quantity * s."Net Price" AS amt
           FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
           LEFT JOIN Product p ON p.ProductKey = s.ProductKey
           LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
           WHERE d.Year = 2024),
cs AS (SELECT Color, ck, sum(amt) AS s FROM l GROUP BY ALL),
band AS (SELECT cs.*, (SELECT max(g.Segment) FROM Segments g WHERE cs.s >= g."Min Sales" AND cs.s < g."Max Sales") AS seg FROM cs),
cl AS (SELECT Color FROM Product UNION SELECT NULL),
r AS (
  SELECT cl.Color,
         (SELECT sum(amt) FROM l WHERE l.Color IS NOT DISTINCT FROM cl.Color) AS sales,
         (SELECT nullif(count(DISTINCT coalesce(ck, -1)), 0) FROM l WHERE l.Color IS NOT DISTINCT FROM cl.Color) AS vals,
         (SELECT nullif(count(DISTINCT ck), 0) FROM l WHERE l.Color IS NOT DISTINCT FROM cl.Color) AS rws,
         (SELECT nullif(count(DISTINCT ck), 0) FROM l WHERE l.Color IS NOT DISTINCT FROM cl.Color) AS dck,
         (SELECT string_agg(DISTINCT coalesce(Country, ''), '|' ORDER BY coalesce(Country, '')) FROM l
           WHERE l.Color IS NOT DISTINCT FROM cl.Color) AS countries,
         (SELECT nullif(count(*), 0) FROM band b WHERE b.Color IS NOT DISTINCT FROM cl.Color AND b.seg = 'Low') AS low,
         (SELECT nullif(count(*), 0) FROM band b WHERE b.Color IS NOT DISTINCT FROM cl.Color AND (b.seg IS NULL OR b.seg <> 'Low')) AS hi
  FROM cl)
SELECT * FROM r
WHERE coalesce(sales, vals, rws, dck, low, hi) IS NOT NULL OR countries IS NOT NULL
ORDER BY Color NULLS FIRST
