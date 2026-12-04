-- Per product name and year: the returns; the average over the year's quarters of the dense rank, among
-- names, of the rank among years of all sales (all sales ignore every filter, so every rank ties).
WITH n AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
alls AS (SELECT sum(Amount) AS v FROM Sales),
yr AS (SELECT y.Year, 1 + (SELECT count(*) FROM y y2, alls WHERE alls.v > alls.v) AS inner_rank FROM y),
nr AS (SELECT n.Name, 1 + (SELECT count(DISTINCT yr.inner_rank) FROM yr WHERE yr.inner_rank > (SELECT max(inner_rank) FROM yr)) AS outer_rank FROM n),
r AS (
  SELECT n.Name, y.Year,
         (SELECT sum(x.ReturnQty) FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d."Date" = x."Date"
           WHERE p.Name = n.Name AND d.Year = y.Year) AS m0,
         CASE WHEN y.Year IS NULL OR EXISTS (SELECT 1 FROM "Date" d WHERE d.Year = y.Year)
              THEN (SELECT avg(outer_rank) FROM nr WHERE nr.Name IS NOT DISTINCT FROM n.Name) END AS m1
  FROM n, y)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
