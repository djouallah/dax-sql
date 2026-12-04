-- the bands of the query's table, by year (Date's blank row: sales of dates out of Date): the
-- customers with sales that year (the filter reaches Customer through the two-way relationship;
-- Customer's blank row for sales of unknown customers) whose sales that year fall in the band
WITH bands(Band, Lo, Hi) AS (VALUES ('Negative', -1000000000.0, 0.0), ('Small', 0.0, 100.0),
  ('Mid', 100.0, 1000.0), ('Large', 1000.0, 1000000000000.0)),
f AS (
  SELECT d.Year, c.CustomerKey AS ck, x.Quantity * x."Unit Price" AS amt
  FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Order Date"
  LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey),
pc AS (SELECT Year, ck, SUM(amt) AS s FROM f GROUP BY Year, ck)
SELECT b.Band, pc.Year, COUNT(*)
FROM bands b JOIN pc ON pc.s IS NOT NULL AND pc.s >= b.Lo AND pc.s < b.Hi
GROUP BY b.Band, pc.Year
ORDER BY b.Band, pc.Year NULLS FIRST
