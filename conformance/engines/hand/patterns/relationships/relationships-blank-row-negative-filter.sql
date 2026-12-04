-- By year: <> and NOT IN on Product[Color] keep the blank row (sales of products missing from Product).
WITH f AS (
  SELECT d."Year", s.Quantity * s."Net Price" AS amt, p.Color
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT "Year", SUM(amt),
       SUM(amt) FILTER (WHERE Color = 'Black'),
       SUM(amt) FILTER (WHERE Color IS DISTINCT FROM 'Black'),
       SUM(amt) FILTER (WHERE Color IS DISTINCT FROM 'Black'),
       SUM(amt) FILTER (WHERE Color <> 'Black' AND Color <> '')
FROM f GROUP BY "Year" ORDER BY "Year"
