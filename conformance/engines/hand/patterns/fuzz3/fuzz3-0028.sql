-- SUM(Budget) sees no filter (no context transition): never blank. Per category (and its blank row):
-- sales delivered up to the last date x (when its sales with order and delivery dates in the
-- period exist) the sales on its last order date. TOPN 1 by that DESC, Category ASC.
WITH s AS (SELECT sc.CategoryKey, s."Order Date" AS od, s."Delivery Date" AS dd, s.Quantity * s."Net Price" AS a FROM Sales s
           JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey),
mx AS (SELECT max(Date) AS d FROM "Date"),
cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
v AS (SELECT c.Category,
   CASE WHEN (SELECT sum(Budget) FROM Budget) IS NULL THEN 0
        ELSE (SELECT sum(a) FROM s, mx WHERE s.CategoryKey = c.CategoryKey AND s.dd <= mx.d AND s.dd IN (SELECT Date FROM "Date")) END AS x,
   CASE WHEN (SELECT sum(a) FROM s WHERE s.CategoryKey = c.CategoryKey AND s.od IN (SELECT Date FROM "Date") AND s.dd IN (SELECT Date FROM "Date")) IS NULL THEN 0
        ELSE (SELECT sum(a) FROM s WHERE s.CategoryKey = c.CategoryKey
              AND s.od = (SELECT max(od) FROM s s2 WHERE s2.CategoryKey = c.CategoryKey AND s2.od IN (SELECT Date FROM "Date"))) END AS y
   FROM cats c),
t AS (SELECT Category, x * y AS m0 FROM v)
SELECT Category, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, Category ASC NULLS FIRST) AS r FROM t) WHERE r <= 1
