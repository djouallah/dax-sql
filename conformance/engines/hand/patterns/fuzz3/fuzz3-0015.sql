-- The CALCULATE in TOPN turns every row context into filters, the outer City and Day Name too, and
-- ALLSELECTED(Product[Color]) drops the color: per (city, day name), each color of VALUES (its blank
-- row too) gets the subcategories (blank row too) tied at the top Segment Customer Count, blank
-- (every one when none has a count) included. Segment Customer Count: customers whose sales there
-- are not blank and fall in a segment.
WITH sa AS (SELECT c.City, d."Day Name" AS dn, p.SubcategoryKey, s.CustomerKey, s.Quantity * s."Net Price" AS a
            FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d.Date = s."Order Date"
            JOIN Product p ON p.ProductKey = s.ProductKey),
cust AS (SELECT City, dn, SubcategoryKey, CustomerKey, sum(a) AS a FROM sa GROUP BY ALL),
seg AS (SELECT City, dn, SubcategoryKey, count(*) AS n FROM cust
        WHERE a IS NOT NULL AND EXISTS (SELECT 1 FROM Segments g WHERE cust.a >= g."Min Sales" AND cust.a < g."Max Sales")
        GROUP BY ALL),
cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
days AS (SELECT DISTINCT "Day Name" AS dn FROM "Date" UNION ALL SELECT NULL),
subs AS (SELECT SubcategoryKey AS k FROM Subcategory UNION ALL SELECT NULL),
colors AS (SELECT count(DISTINCT Color) + 1 AS n FROM Product),
cell AS (SELECT ci.City, dd.dn, sb.k, seg.n FROM cities ci CROSS JOIN days dd CROSS JOIN subs sb
         LEFT JOIN seg ON seg.City = ci.City AND seg.dn = dd.dn AND seg.SubcategoryKey = sb.k),
mx AS (SELECT City, dn, max(n) AS m FROM cell GROUP BY ALL),
top AS (SELECT cell.City, cell.dn, count(*) AS t FROM cell JOIN mx ON mx.City IS NOT DISTINCT FROM cell.City AND mx.dn IS NOT DISTINCT FROM cell.dn
        WHERE cell.n IS NOT DISTINCT FROM mx.m GROUP BY ALL)
SELECT top.City, top.dn, top.t * colors.n FROM top, colors
