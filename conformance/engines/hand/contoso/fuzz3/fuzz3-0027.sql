-- No filter: customers (with the blank row) times distinct prices (DISTINCTCOUNT: no blank row); year-to-date sales; red sales.
WITH l AS (SELECT max("Date") AS last FROM "Date")
SELECT CASE WHEN (SELECT max(Amount) FROM Sales) IS NULL THEN 0
            ELSE ((SELECT count(DISTINCT Customer) FROM Customer) + 1) * (SELECT count(DISTINCT Price) FROM Product) END,
       (SELECT sum(s.Amount) FROM Sales s WHERE s.OrderDate BETWEEN date_trunc('year', l.last) AND l.last),
       (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red')
FROM l
