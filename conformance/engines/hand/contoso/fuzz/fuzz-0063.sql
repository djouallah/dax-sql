-- Per customer (with its blank row): the smallest return of quarter 3 (Customer reaches neither
-- Returns nor Product), Accessories' distinct prices, and the products.
WITH custs AS (SELECT Customer FROM Customer UNION ALL SELECT NULL)
SELECT u.Customer,
  (SELECT min(r.ReturnQty) FROM Returns r JOIN "Date" d ON d."Date" = r."Date" WHERE d.Quarter = 3),
  (SELECT NULLIF(count(DISTINCT p.Price), 0) FROM Product p JOIN Category c ON c.CategoryKey = p.CategoryKey WHERE c.Category = 'Accessories'),
  (SELECT count(*) FROM Product)
FROM custs u
