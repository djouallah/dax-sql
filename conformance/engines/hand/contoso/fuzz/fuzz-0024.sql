-- Month, year 2024, color of Mountain Bike and Helmet: average quantity over the same month's sales a year before.
WITH g AS (SELECT DISTINCT d.Month, d.Year, p.Color FROM "Date" d, Product p
           WHERE d.Year = 2024 AND p.Name IN ('Mountain Bike', 'Helmet')),
f AS (SELECT d.Month, d.Year, d."Date", p.Color, s.Qty, s.Amount FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
      JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name IN ('Mountain Bike', 'Helmet')),
r AS (
  SELECT g.*,
         (SELECT avg(Qty) FROM f WHERE f.Month = g.Month AND f.Year = g.Year AND f.Color = g.Color)
           / nullif((SELECT sum(Amount) FROM f WHERE f.Color = g.Color AND f.Month = g.Month AND f.Year = g.Year - 1), 0) AS m0
  FROM g)
SELECT * FROM r WHERE m0 IS NOT NULL
