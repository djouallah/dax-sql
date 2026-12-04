-- German customers, Year 2024: sales, the sales band (Segments), first purchase ever (ignores the year).
WITH c AS (SELECT CustomerKey, Customer FROM Customer WHERE Country = 'Germany'),
g AS (SELECT c.Customer,
        (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
          JOIN Customer cc USING (CustomerKey)
          WHERE cc.Customer = c.Customer AND cc.Country = 'Germany' AND d.Year = 2024) AS amt,
        (SELECT min(s."Order Date") FROM Sales s JOIN Customer cc USING (CustomerKey)
          WHERE cc.Customer = c.Customer AND cc.Country = 'Germany') AS fp
      FROM (SELECT DISTINCT Customer FROM c) c)
SELECT Customer, amt,
  CASE WHEN amt IS NOT NULL THEN (SELECT max(Segment) FROM Segments WHERE amt >= "Min Sales" AND amt < "Max Sales") END,
  fp
FROM g WHERE amt IS NOT NULL OR fp IS NOT NULL
ORDER BY amt DESC NULLS LAST, Customer
