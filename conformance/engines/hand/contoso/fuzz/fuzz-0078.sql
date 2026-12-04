-- Per city (with its blank row) and product name and color (with the Product blank row), the year to
-- date being the last year: its sales rounded times its products with sales there; the product's
-- average return (Customer does not reach Returns), twice.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
     prods AS (SELECT DISTINCT Name, Color FROM Product UNION ALL SELECT NULL, NULL),
     ly AS (SELECT "Year" FROM "Date" ORDER BY "Date" DESC LIMIT 1),
     sx AS (SELECT s.ProductKey, s.Amount, c.City, p.Name, p.Color FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
              JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Year" = (SELECT "Year" FROM ly)),
     r AS (
  SELECT c.City, p.Name, p.Color,
    round((SELECT sum(Amount) FROM sx WHERE sx.City = c.City AND sx.Name = p.Name AND sx.Color = p.Color), 1)
      * abs((SELECT NULLIF(count(*), 0) FROM Product q WHERE q.Name = p.Name AND q.Color = p.Color
              AND (SELECT sum(Amount) FROM sx WHERE sx.ProductKey = q.ProductKey AND sx.City = c.City) > 0)) AS m0,
    (SELECT avg(r.ReturnQty) FROM Returns r JOIN Product q ON q.ProductKey = r.ProductKey WHERE q.Name = p.Name AND q.Color = p.Color) AS m1
  FROM cities c, prods p)
SELECT City, Name, Color, m0, m1, m1 FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
