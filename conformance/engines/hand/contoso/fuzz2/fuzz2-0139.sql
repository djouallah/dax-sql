-- Per color (blank row included), months 6 and 9: m0 the years with sales by ship date there;
-- m1 the year-to-date sales over dates of 1999 (none: blank); m2 the city targets (Date and Product
-- do not reach CityTarget), year to date.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     years AS (SELECT DISTINCT Year FROM "Date" WHERE Month IN (6, 9)),
     ytd AS (SELECT Date FROM "Date"
             WHERE Date <= (SELECT max(Date) FROM "Date" WHERE Month IN (6, 9))
               AND year(Date) = year((SELECT max(Date) FROM "Date" WHERE Month IN (6, 9)))),
     v AS (SELECT c.Color,
             (SELECT NULLIF(count(*), 0) FROM years y
               WHERE (SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey)
                        JOIN "Date" d ON d.Date = s.ShipDate
                       WHERE p.Color IS NOT DISTINCT FROM c.Color AND d.Year = y.Year AND d.Month IN (6, 9)) > 0) AS m0,
             (SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey)
               WHERE p.Color IS NOT DISTINCT FROM c.Color
                 AND s.OrderDate IN (SELECT Date FROM "Date" WHERE Date BETWEEN DATE '1999-01-01' AND DATE '1999-01-01')) AS m1,
             CASE WHEN EXISTS (SELECT 1 FROM ytd) THEN (SELECT sum(Target) FROM CityTarget) END AS m2
           FROM colors c)
SELECT * FROM v WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
