-- Per city by year (blank rows included), no CALCULATE around COUNTROWS: for each quarter of
-- VALUES(Quarter) (blank row included), TOPN 1 of the product names (blank row included) by the
-- return rate (returns of the name, sales of the name and city) in the quarter before the one the
-- year and quarter select; ties kept, so a quarter where every rate is blank counts every name.
WITH ci AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
yr AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
qu AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
nm AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
-- the previous quarter's dates for a (year, quarter): the selected quarter's months moved back 3
prev AS (
  SELECT y."Year", q.Quarter, p."Date"
  FROM yr y, qu q, "Date" p
  WHERE EXISTS (SELECT 1 FROM "Date" d WHERE d."Year" = y."Year" AND d.Quarter = q.Quarter)
    AND (p."Year" * 4 + p.Quarter) = (y."Year" * 4 + q.Quarter) - 1),
rate AS (
  SELECT c.City, y."Year", q.Quarter, n.Name,
    (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey
       WHERE p.Name = n.Name AND r."Date" IN (SELECT "Date" FROM prev WHERE prev."Year" = y."Year" AND prev.Quarter = q.Quarter))::DOUBLE
    / nullif((SELECT sum(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
       WHERE p.Name = n.Name AND cu.City = c.City
         AND s.OrderDate IN (SELECT "Date" FROM prev WHERE prev."Year" = y."Year" AND prev.Quarter = q.Quarter)), 0) AS rr
  FROM ci c, yr y, qu q, nm n),
top AS (
  SELECT City, "Year", Quarter, count(*) FILTER (WHERE rr IS NOT DISTINCT FROM mx) AS k
  FROM (SELECT *, max(rr) OVER (PARTITION BY City, "Year", Quarter) AS mx FROM rate)
  GROUP BY City, "Year", Quarter)
SELECT c.City, y."Year", abs((SELECT sum(k) FROM top t WHERE t.City IS NOT DISTINCT FROM c.City AND t."Year" IS NOT DISTINCT FROM y."Year")) AS m0
FROM ci c, yr y
