-- Per country (with Customer's blank row), under categories Bikes and Clothing (matched without case):
-- sales, customers in band High or Top, customers in band Medium, sales in Paris and Lyon, Top's order.
WITH cat AS (SELECT CategoryKey FROM Category WHERE lower(Category) IN ('bikes', 'clothing')),
ls AS (SELECT s.*, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
       JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey WHERE sc.CategoryKey IN (SELECT CategoryKey FROM cat)),
cs AS (SELECT c.Country, c.City, c.CustomerKey, sum(ls.amt) AS s FROM ls JOIN Customer c ON c.CustomerKey = ls.CustomerKey GROUP BY ALL),
band AS (SELECT cs.*, (SELECT max(g.Segment) FROM Segments g WHERE cs.s >= g."Min Sales" AND cs.s < g."Max Sales") AS seg FROM cs),
co AS (SELECT DISTINCT Country FROM Customer UNION ALL SELECT NULL)
SELECT co.Country,
       (SELECT sum(s) FROM band WHERE band.Country = co.Country),
       (SELECT nullif(count(*), 0) FROM band WHERE band.Country = co.Country AND upper(seg) IN ('HIGH', 'TOP')),
       (SELECT nullif(count(*), 0) FROM band WHERE band.Country = co.Country AND upper(seg) = 'MEDIUM'),
       (SELECT sum(s) FROM band WHERE band.Country = co.Country AND upper(City) IN ('PARIS', 'LYON')),
       (SELECT min("Segment Order") FROM Segments WHERE upper(Segment) = 'TOP')
FROM co ORDER BY co.Country NULLS FIRST
