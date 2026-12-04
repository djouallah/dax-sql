-- by Year, the customers of segment Retail or "" (customer 11; the blank segment is not ""):
-- their lines, the customers of those lines, and all the customers (the blank row too: ALL of the
-- key) less the keys left in Customer under the year and segment filters
WITH cust AS (
  SELECT CustomerKey FROM Customer WHERE Segment IN ('Retail', '')
), o AS (
  SELECT d.Year, s.CustomerKey
  FROM Sales AS s JOIN cust USING (CustomerKey) LEFT JOIN "Date" AS d ON d."Date" = s."Order Date"
), years AS (
  SELECT DISTINCT Year FROM "Date" UNION SELECT NULL
), allkeys AS (
  SELECT DISTINCT CustomerKey FROM Customer UNION SELECT NULL
), r AS (
  SELECT y.Year,
    (SELECT nullif(COUNT(*), 0) FROM o WHERE o.Year IS NOT DISTINCT FROM y.Year) AS lines,
    (SELECT nullif(COUNT(DISTINCT CustomerKey), 0) FROM o WHERE o.Year IS NOT DISTINCT FROM y.Year) AS active,
    (SELECT nullif(COUNT(*), 0) FROM allkeys AS a WHERE NOT EXISTS (SELECT 1 FROM o WHERE o.Year IS NOT DISTINCT FROM y.Year AND o.CustomerKey IS NOT DISTINCT FROM a.CustomerKey)) AS inactive
  FROM years AS y
)
SELECT * FROM r
WHERE lines IS NOT NULL OR active IS NOT NULL OR inactive IS NOT NULL
ORDER BY Year NULLS FIRST
