-- By 'Date'[Year] (with Date's blank row): Sales Amount, and Sales Amount under each Adjust item
-- (the model's items): Current by order year; PY the order year before (in the Date table); YTD the
-- year up to its last date (the blank row: no dates); Shipped by ship year (USERELATIONSHIP: blank
-- or out-of-range ship dates in the blank row); Per Customer over the distinct non-blank
-- customers. Their max, min, and "item=FIXED(value, 2)" joined in Ordinal order (FIXED of a blank: 0.00).
WITH items AS (
  SELECT * FROM (VALUES (0, 'Current'), (1, 'PY'), (2, 'YTD'), (3, 'Shipped'), (4, 'Per Customer')) AS t(Ordinal, Adjust)),
f AS (
  SELECT od.Year AS oy, sd.Year AS sy, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales s
  LEFT JOIN "Date" od ON od."Date" = s."Order Date"
  LEFT JOIN "Date" sd ON sd."Date" = s."Ship Date"),
y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
v AS (
  SELECT y.Year, i.Ordinal, i.Adjust,
    CASE i.Ordinal
      WHEN 0 THEN (SELECT SUM(amt) FROM f WHERE f.oy IS NOT DISTINCT FROM y.Year)
      WHEN 1 THEN (SELECT SUM(amt) FROM f WHERE y.Year IS NOT NULL AND f.oy = y.Year - 1)
      WHEN 2 THEN (SELECT SUM(amt) FROM f WHERE y.Year IS NOT NULL AND f.oy = y.Year)
      WHEN 3 THEN (SELECT SUM(amt) FROM f WHERE f.sy IS NOT DISTINCT FROM y.Year)
      WHEN 4 THEN (SELECT SUM(amt) / NULLIF(COUNT(DISTINCT CustomerKey), 0) FROM f WHERE f.oy IS NOT DISTINCT FROM y.Year)
    END AS val
  FROM y CROSS JOIN items i)
SELECT Year,
  (SELECT SUM(amt) FROM f WHERE f.oy IS NOT DISTINCT FROM v.Year) AS sales,
  MAX(val), MIN(val),
  string_agg(Adjust || '=' || printf('%.2f', round(COALESCE(val, 0), 2)), '; ' ORDER BY Ordinal)
FROM v
GROUP BY Year
ORDER BY Year NULLS FIRST
