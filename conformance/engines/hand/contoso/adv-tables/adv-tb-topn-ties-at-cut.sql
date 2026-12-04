-- TOPN(2) of VALUES(Product[Name]) (blank row included) by [Returned] descending, ties at the cut kept; blank compares as 0.
WITH v AS (SELECT Name FROM Product UNION SELECT NULL),
r AS (SELECT v.Name, coalesce(sum(rt.ReturnQty), 0) AS k FROM v LEFT JOIN Product p ON p.Name = v.Name LEFT JOIN Returns rt ON rt.ProductKey = p.ProductKey GROUP BY v.Name)
SELECT Name FROM r a WHERE (SELECT count(*) FROM r b WHERE b.k > a.k) < 2 ORDER BY Name NULLS FIRST
