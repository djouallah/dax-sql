-- Year and month of Date (its blank row too) by product name (with Product's blank row): the
-- targets or the ship-date sales a year earlier, whichever is larger; the largest quantity per
-- category of the sales there; the sales a year earlier.
WITH g AS (SELECT DISTINCT Year, Month FROM "Date" UNION ALL SELECT NULL, NULL),
n AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
f AS (SELECT s.*, p.Name, p.CategoryKey FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey),
x AS (SELECT g.Year, n.Name, g.Month,
             (SELECT sum(Target) FROM CityTarget) AS tt,
             (SELECT sum(f.Amount) FROM f WHERE f.Name = n.Name AND year(f.ShipDate) = g.Year - 1 AND month(f.ShipDate) = g.Month) AS ship_py,
             (SELECT count(DISTINCT f.CategoryKey) * max(f.Qty) FROM f WHERE f.Name = n.Name AND year(f.OrderDate) = g.Year AND month(f.OrderDate) = g.Month) AS m1,
             (SELECT sum(f.Amount) FROM f WHERE f.Name = n.Name AND year(f.OrderDate) = g.Year - 1 AND month(f.OrderDate) = g.Month) AS m2
      FROM g, n),
r AS (SELECT Year, Name, Month, CASE WHEN tt IS NULL THEN ship_py WHEN ship_py IS NULL THEN tt ELSE greatest(tt, ship_py) END AS m0,
             nullif(m1, 0) AS m1, m2 FROM x)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
