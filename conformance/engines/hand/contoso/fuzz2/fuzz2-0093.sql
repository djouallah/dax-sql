-- Categories "zz-none" and "Bikes" only. Per year: twice the count of products with sales; returns year to date.
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
pc AS (SELECT p.* FROM Product p JOIN Category c ON c.CategoryKey = p.CategoryKey WHERE c.Category IN ('zz-none', 'Bikes')),
r AS (
  SELECT y.Year,
         (SELECT nullif(count(*), 0) FROM pc
           WHERE (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
                   WHERE s.ProductKey = pc.ProductKey AND d.Year = y.Year) > 0) * 2 AS m0,
         (SELECT sum(x.ReturnQty) FROM Returns x JOIN pc ON pc.ProductKey = x.ProductKey
           WHERE x."Date" BETWEEN make_date(y.Year, 1, 1) AND (SELECT max("Date") FROM "Date" WHERE Year = y.Year)) AS m1
  FROM y)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
