-- Category by city (blank rows included) in Q3 2023: m0 = 0 where the category has no product, else the
-- largest sale (none); m1 = sales by ship date * 2 + returns in that quarter, every product (none).
WITH k AS (SELECT DISTINCT Category FROM Category UNION SELECT NULL),
c AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
dd AS (SELECT "Date" FROM "Date" WHERE Quarter IN (3) AND Year IN (2023, -1)),
f AS (SELECT x.Category, cu.City, s.* FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
      JOIN Category x ON x.CategoryKey = p.CategoryKey JOIN Customer cu ON cu.CustomerKey = s.CustomerKey),
r AS (
  SELECT k.Category, c.City,
         CASE WHEN (SELECT count(*) FROM Product p JOIN Category x ON x.CategoryKey = p.CategoryKey WHERE x.Category = k.Category) = 0
                   AND NOT (k.Category IS NULL AND EXISTS (SELECT 1 FROM Product p WHERE p.CategoryKey NOT IN (SELECT CategoryKey FROM Category)))
              THEN 0
              ELSE (SELECT max(Amount) FROM f WHERE f.Category = k.Category AND f.City = c.City AND f.OrderDate IN (SELECT "Date" FROM dd)) END AS m0,
         CASE WHEN sh.v IS NULL AND rt.v IS NULL THEN NULL ELSE coalesce(sh.v * 2, 0) + coalesce(rt.v, 0) END AS m1
  FROM k, c,
       LATERAL (SELECT sum(Amount) AS v FROM f WHERE f.City = c.City AND f.ShipDate IN (SELECT "Date" FROM dd)) sh,
       LATERAL (SELECT sum(ReturnQty) AS v FROM Returns x WHERE x."Date" IN (SELECT "Date" FROM dd)) rt)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
