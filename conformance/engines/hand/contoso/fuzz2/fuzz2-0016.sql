-- Price 800: per color, the year to date of the last date (its year's sales); MAXX over its one price is the same.
WITH yr AS (SELECT max("Date") AS last FROM "Date"),
r AS (SELECT p.Color, sum(s.Amount) AS m FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey, yr
      WHERE p.Price = 800 AND s.OrderDate BETWEEN date_trunc('year', yr.last) AND yr.last GROUP BY p.Color)
SELECT Color, m, m FROM r WHERE m IS NOT NULL
