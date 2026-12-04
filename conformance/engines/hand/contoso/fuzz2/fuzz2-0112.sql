-- Per product name and year: count of returns over sales; the distinct cities (never blank: every combination).
WITH n AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL)
SELECT n.Name, y.Year,
       (SELECT nullif(count(*), 0) FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d."Date" = x."Date"
         WHERE p.Name = n.Name AND d.Year = y.Year)
       / nullif((SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate
                 WHERE p.Name = n.Name AND d.Year = y.Year), 0),
       (SELECT count(DISTINCT City) FROM Customer)
FROM n, y
