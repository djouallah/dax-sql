-- VALUES(Product[Price]) has the blank row (Product is on the one side of sales_product); after 60 in DESC is below 60, blank compares as 0.
SELECT Price FROM (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL) v
WHERE coalesce(Price, 0) < 60
ORDER BY Price NULLS FIRST
