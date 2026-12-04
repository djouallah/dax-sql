-- VALUES(Subcategory[Subcategory]) holds Subcategory's blank row (one side of Product); a blank
-- sales value compares as 0.
WITH subs AS (SELECT DISTINCT Subcategory FROM Subcategory UNION ALL SELECT NULL),
s AS (SELECT sc.Subcategory, sum(sa.Quantity * sa."Net Price") AS a
      FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
      JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey GROUP BY sc.Subcategory),
t AS (SELECT subs.Subcategory, s.a FROM subs LEFT JOIN s ON s.Subcategory = subs.Subcategory)
SELECT t.Subcategory, t.a, (SELECT count(*) FROM t u WHERE coalesce(u.a, 0) >= coalesce(t.a, 0)) FROM t
