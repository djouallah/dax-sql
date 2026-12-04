-- the Retail role: only the sales of Retail customers; by year and Adjust item: Current, PY (the
-- year before, within the Date table) and Per Customer (Sales Amount over the year's customers;
-- Lines is not among the item's measures, so as it is)
WITH f AS (
  SELECT year(x."Order Date") AS y, x.CustomerKey, x.Quantity * x."Unit Price" AS amt
  FROM Sales x JOIN Customer c ON c.CustomerKey = x.CustomerKey
  WHERE c.Segment = 'Retail' AND x."Order Date" IN (SELECT "Date" FROM "Date")),
yrs AS (SELECT DISTINCT Year FROM "Date"),
items AS (SELECT * FROM (VALUES ('Current', 0), ('PY', 1), ('Per Customer', 4)) v(item, ord)),
m AS (
  SELECT d.Year, i.item, i.ord,
    CASE i.item
      WHEN 'PY' THEN (SELECT SUM(amt) FROM f WHERE f.y = d.Year - 1 AND d.Year - 1 IN (SELECT Year FROM yrs))
      WHEN 'Per Customer' THEN (SELECT SUM(amt) FROM f WHERE f.y = d.Year) / NULLIF((SELECT COUNT(DISTINCT CustomerKey) FROM f WHERE f.y = d.Year), 0)
      ELSE (SELECT SUM(amt) FROM f WHERE f.y = d.Year) END AS sales,
    CASE i.item
      WHEN 'PY' THEN (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.y = d.Year - 1)
      ELSE (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.y = d.Year) END AS lines
  FROM yrs d CROSS JOIN items i)
SELECT * FROM m WHERE sales IS NOT NULL OR lines IS NOT NULL
ORDER BY Year, ord
