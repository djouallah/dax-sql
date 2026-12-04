-- No filter: no single product name, so the year-to-date sales; no single year, so m1 is blank.
WITH l AS (SELECT max("Date") AS last FROM "Date"),
r AS (SELECT CASE WHEN (SELECT count(DISTINCT Name) FROM Product) = 1 AND (SELECT min(Name) FROM Product) = 'Jersey'
                  THEN (SELECT max(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Price > 20)
                  ELSE (SELECT sum(s.Amount) FROM Sales s WHERE s.OrderDate BETWEEN date_trunc('year', l.last) AND l.last) END AS m0,
             CASE WHEN (SELECT count(DISTINCT Year) FROM "Date") = 1
                  THEN (SELECT sum(Qty) FROM Sales) * (SELECT count(DISTINCT Quarter) FROM "Date") * 2
                       + greatest((SELECT count(*) FROM Product), (SELECT count(DISTINCT Color) FROM Product)) END AS m1
      FROM l)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
