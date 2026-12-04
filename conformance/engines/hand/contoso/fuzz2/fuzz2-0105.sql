-- Per product name and year: returns over (products sold + orders per customer); the product count
-- (Date does not filter Product: the empty date range changes nothing) when the year has one month; distinct customers of the name in Clothing, or 0.
WITH n AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
sf AS (SELECT s.*, p.Name, d.Year, c.Category FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
       JOIN Category c ON c.CategoryKey = p.CategoryKey JOIN "Date" d ON d."Date" = s.OrderDate),
rf AS (SELECT x.*, p.Name, d.Year FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d."Date" = x."Date"),
v AS (
  SELECT n.Name, y.Year,
         (SELECT nullif(count(*), 0) FROM rf WHERE rf.Name = n.Name AND rf.Year = y.Year) AS ret,
         (SELECT nullif(count(*), 0) FROM Product p WHERE p.Name = n.Name
            AND (SELECT sum(Amount) FROM sf WHERE sf.ProductKey = p.ProductKey AND sf.Year = y.Year) > 0) AS ps,
         (SELECT nullif(count(*), 0) FROM sf WHERE sf.Name = n.Name AND sf.Year = y.Year) AS orders,
         (SELECT nullif(count(*), 0) FROM Customer) AS custs,
         CASE WHEN y.Year IS NULL OR (SELECT count(DISTINCT Month) FROM "Date" d WHERE d.Year = y.Year) = 1
              THEN (SELECT nullif(count(*), 0) FROM Product p WHERE p.Name = n.Name) END AS pcnt,
         (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM sf WHERE sf.Name = n.Name AND sf.Year = y.Year AND sf.Category = 'Clothing') AS cl
  FROM n, y),
w AS (SELECT *, CASE WHEN ps IS NULL AND orders IS NULL THEN NULL ELSE coalesce(ps, 0) + coalesce(orders / custs, 0) END AS den FROM v)
SELECT Name, Year, ret / nullif(den, 0), abs(pcnt), round(coalesce(cl, 0), 1) FROM w
