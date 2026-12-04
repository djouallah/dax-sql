-- Per year (blank row included): the rank, among ALL(Product[Price]) (blank row included), of DIVIDE([Big Orders],
-- MAX(Sales[Qty])) over the products not named Mountain Bike; all ties kept by TOPN 3.
WITH years AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
prices AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
s AS (SELECT s.*, p.Price, d."Year" FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey AND p.Name <> 'Mountain Bike' JOIN "Date" d ON d."Date" = s.OrderDate),
cell AS (SELECT y."Year", pr.Price, false AS allp,
    (SELECT NULLIF(count(*) FILTER (WHERE Amount > 100), 0) FROM s WHERE s."Year" IS NOT DISTINCT FROM y."Year" AND s.Price IS NOT DISTINCT FROM pr.Price) AS bo,
    (SELECT max(Qty) FROM s WHERE s."Year" IS NOT DISTINCT FROM y."Year" AND s.Price IS NOT DISTINCT FROM pr.Price) AS mq
  FROM years y, prices pr
  UNION ALL
  SELECT y."Year", NULL, true,
    (SELECT NULLIF(count(*) FILTER (WHERE Amount > 100), 0) FROM s WHERE s."Year" IS NOT DISTINCT FROM y."Year"),
    (SELECT max(Qty) FROM s WHERE s."Year" IS NOT DISTINCT FROM y."Year")
  FROM years y),
v AS (SELECT *, CASE WHEN mq IS NULL OR mq = 0 THEN NULL ELSE bo / mq END AS val FROM cell),
rk AS (SELECT a."Year", 1 + (SELECT count(*) FROM v b WHERE NOT b.allp AND b."Year" IS NOT DISTINCT FROM a."Year" AND coalesce(b.val, 0) > coalesce(a.val, 0)) AS m0
  FROM v a WHERE a.allp)
SELECT * FROM rk QUALIFY rank() OVER (ORDER BY m0 DESC) <= 3
