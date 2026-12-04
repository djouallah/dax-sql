-- No product name in scope (blank); products sold * 2 + orders; sales of the previous year.
SELECT CASE WHEN (SELECT count(*) FROM (SELECT DISTINCT Name FROM Product UNION SELECT NULL)) = 1 THEN (SELECT count(*) FROM Returns) END,
       (SELECT count(*) FROM Product p WHERE (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey) > 0) * 2
         + (SELECT count(*) FROM Sales),
       abs((SELECT sum(s.Amount) FROM Sales s
            WHERE s.OrderDate IN (SELECT d."Date" FROM "Date" d WHERE d."Date" + INTERVAL 1 YEAR IN (SELECT "Date" FROM "Date"))))
