-- Per (price, name) of the products both red (or "zz-none") and named Mountain Bike, per quarter:
-- m0 the years whose products sold (colors with red sales over 1000 between 2023-10-12 and
-- 2024-05-14) exceed 1; m1 the dense rank of the year's value among all years.
WITH prods AS (SELECT DISTINCT Price, Name FROM Product
               WHERE Color IN ('Red', 'zz-none') AND Name IN ('Mountain Bike')),
     qs AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
     okcolors AS (SELECT DISTINCT p.Color FROM Product p WHERE p.Color IN ('Red', 'zz-none')
                    AND (SELECT sum(s.Amount) FROM Sales s JOIN Product x USING (ProductKey)
                          WHERE x.Color = 'Red' AND x.Name = 'Mountain Bike'
                            AND s.OrderDate BETWEEN DATE '2023-10-12' AND DATE '2024-05-14') > 1000),
     v AS (SELECT g.Price, g.Name, q.Quarter,
             (SELECT NULLIF(count(*), 0) FROM (SELECT DISTINCT Year FROM "Date" WHERE Quarter = q.Quarter) y
               WHERE (SELECT count(DISTINCT p.ProductKey) FROM Sales s JOIN Product p USING (ProductKey)
                        JOIN "Date" d ON d.Date = s.OrderDate
                       WHERE p.Price = g.Price AND p.Name = g.Name AND p.Color IN (SELECT Color FROM okcolors)
                         AND d.Year = y.Year AND d.Quarter = q.Quarter) > 1) AS m0,
             CASE WHEN EXISTS (SELECT 1 FROM Sales s JOIN Product p USING (ProductKey)
                                JOIN "Date" d ON d.Date = s.OrderDate
                               WHERE p.Price = g.Price AND p.Name = g.Name AND d.Quarter = q.Quarter)
                  THEN 1 END AS m1
           FROM prods g, qs q)
SELECT * FROM v WHERE m0 IS NOT NULL OR m1 IS NOT NULL
