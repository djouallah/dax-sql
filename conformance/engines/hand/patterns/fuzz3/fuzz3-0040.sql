-- No context transition: every subcategory (and the blank row) gets, per month present in Sales, the
-- length of all product names (Product's blank row an empty item) joined with ','; and the quarters.
WITH p AS (SELECT Product FROM Product UNION ALL SELECT ''),
l AS (SELECT sum(length(Product)) + count(*) - 1 AS len FROM p),
m AS (SELECT count(DISTINCT d.Month) AS n FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"),
sc AS (SELECT Subcategory FROM Subcategory UNION ALL SELECT NULL)
SELECT sc.Subcategory, l.len * m.n, (SELECT count(DISTINCT Quarter) FROM "Date") FROM sc, l, m
