-- Per city (with its blank row) and product name and color (with the Product blank row): the
-- product's largest return (returns do not reach Customer); the smallest month of last year's sales
-- (SAMEPERIODLASTYEAR keeps only 2024's dates moved to 2023), blank months skipped; last year's sales.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
     prods AS (SELECT DISTINCT Name, Color FROM Product UNION ALL SELECT NULL, NULL),
     sx AS (SELECT s.Amount, c.City, p.Name, p.Color, d."Year", d."Month"
            FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey
              JOIN "Date" d ON d."Date" = s.OrderDate),
     r AS (
  SELECT c.City, p.Name, p.Color,
    (SELECT max(r.ReturnQty) FROM Returns r JOIN Product q ON q.ProductKey = r.ProductKey WHERE q.Name = p.Name AND q.Color = p.Color) AS m0,
    (SELECT min(t) FROM (SELECT sum(x.Amount) AS t FROM sx x
       WHERE x.City = c.City AND x.Name = p.Name AND x.Color = p.Color AND x."Year" = (SELECT max("Year") FROM "Date") - 1
       GROUP BY x."Month")) AS m1,
    (SELECT sum(x.Amount) FROM sx x WHERE x.City = c.City AND x.Name = p.Name AND x.Color = p.Color
       AND x."Year" = (SELECT max("Year") FROM "Date") - 1) AS m2
  FROM cities c, prods p)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
