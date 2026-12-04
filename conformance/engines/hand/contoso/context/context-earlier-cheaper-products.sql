-- Per price (with the blank row's), the products of ALL(Product) (its blank row too) cheaper than it; blank compares as 0.
WITH prices AS (SELECT DISTINCT Price FROM Product UNION SELECT NULL),
     allp AS (SELECT Price FROM Product UNION ALL SELECT NULL)
SELECT p.Price, (SELECT NULLIF(count(*), 0) FROM allp q WHERE coalesce(q.Price, 0) < coalesce(p.Price, 0))
FROM prices p
