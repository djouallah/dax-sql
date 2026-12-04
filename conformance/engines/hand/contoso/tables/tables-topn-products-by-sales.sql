-- VALUES(Product[Name]) has Product's blank row; ties at the cut are kept; blank sorts lowest.
WITH v AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
m AS (SELECT v.Name,
        (SELECT sum(s.Amount) FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
         WHERE p.Name IS NOT DISTINCT FROM v.Name) AS amt FROM v),
r AS (SELECT Name, rank() OVER (ORDER BY coalesce(amt, 0) DESC) AS rk FROM m)
SELECT Name FROM r WHERE rk <= 2
