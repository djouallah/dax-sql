-- Per year and city: the products (with Product's blank row) whose sales there pass 500; their sales,
-- their quantity * 1000, their count * 1000000.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
     cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
     x AS (SELECT d.Year, c.City, s.ProductKey, s.Amount, s.Qty FROM Sales s LEFT JOIN "Date" d ON d."Date" = s.OrderDate
           LEFT JOIN Customer c USING (CustomerKey)),
     pp AS (SELECT Year, City, ProductKey, sum(Amount) AS a, sum(Qty) AS q FROM x GROUP BY ALL HAVING sum(Amount) > 500),
     r AS (SELECT y.Year, ci.City, sum(pp.a) AS a, sum(pp.q) AS q, count(pp.ProductKey) AS n
           FROM years y CROSS JOIN cities ci
           LEFT JOIN pp ON pp.Year IS NOT DISTINCT FROM y.Year AND pp.City IS NOT DISTINCT FROM ci.City
           GROUP BY ALL)
SELECT Year, City, coalesce(a, 0) + coalesce(q, 0) * 1000 + n * 1000000
FROM r WHERE n > 0 ORDER BY Year NULLS FIRST, City NULLS FIRST
