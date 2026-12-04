-- By year: customers with at least two products of more than 100 of sales that year; customers.
WITH f AS (SELECT s.*, d.Year FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate),
cp AS (SELECT Year, CustomerKey, ProductKey FROM f GROUP BY ALL HAVING sum(Amount) > 100),
cb AS (SELECT Year, CustomerKey FROM cp GROUP BY ALL HAVING count(*) >= 2),
years AS (SELECT DISTINCT Year FROM "Date"),
r AS (SELECT y.Year, (SELECT nullif(count(*), 0) FROM cb WHERE cb.Year = y.Year) AS broad,
        (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM f WHERE f.Year = y.Year) AS custs FROM years y)
SELECT * FROM r WHERE broad IS NOT NULL OR custs IS NOT NULL ORDER BY Year
