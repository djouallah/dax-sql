-- Every Adjust item by 'Date'[Year] (with Date's blank row) on Sales, Quantity, Lines and Margin %:
-- Current by order year; PY the order year before (SAMEPERIODLASTYEAR); YTD the whole order year up
-- to the year's last date; Shipped by ship year (USERELATIONSHIP: blank or out-of-range ship dates
-- fall in the blank row); Per Customer divides Sales and Quantity by the distinct non-blank
-- customers, Lines and Margin % pass through. Cells with all four blank dropped
WITH items AS (
  SELECT * FROM (VALUES (0, 'Current'), (1, 'PY'), (2, 'YTD'), (3, 'Shipped'), (4, 'Per Customer')) AS t(Ordinal, Adjust)
),
f AS (
  SELECT od.Year AS oy, sd.Year AS sy, s.CustomerKey, s.Quantity,
    s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales AS s
  LEFT JOIN "Date" AS od ON od."Date" = s."Order Date"
  LEFT JOIN "Date" AS sd ON sd."Date" = s."Ship Date"
),
y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
cell AS (  -- the year of the sales each item sees, and on which date
  SELECT y.Year, i.Ordinal, i.Adjust,
    CASE WHEN i.Ordinal = 1 THEN y.Year - 1 ELSE y.Year END AS ty,
    i.Ordinal = 3 AS ship,
    i.Ordinal = 2 AND y.Year IS NULL AS none  -- DATESYTD of the blank row: no date
  FROM y CROSS JOIN items AS i
),
a AS (
  SELECT c.Year, c.Ordinal, c.Adjust,
    (SELECT SUM(amt) FROM f WHERE NOT c.none AND (CASE WHEN c.ship THEN f.sy ELSE f.oy END) IS NOT DISTINCT FROM c.ty
       AND NOT (c.Ordinal = 1 AND c.Year IS NULL)) AS amt,
    (SELECT SUM(cost) FROM f WHERE NOT c.none AND (CASE WHEN c.ship THEN f.sy ELSE f.oy END) IS NOT DISTINCT FROM c.ty
       AND NOT (c.Ordinal = 1 AND c.Year IS NULL)) AS cost,
    (SELECT SUM(Quantity) FROM f WHERE NOT c.none AND (CASE WHEN c.ship THEN f.sy ELSE f.oy END) IS NOT DISTINCT FROM c.ty
       AND NOT (c.Ordinal = 1 AND c.Year IS NULL)) AS qty,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE NOT c.none AND (CASE WHEN c.ship THEN f.sy ELSE f.oy END) IS NOT DISTINCT FROM c.ty
       AND NOT (c.Ordinal = 1 AND c.Year IS NULL)) AS lines,
    (SELECT NULLIF(COUNT(DISTINCT CustomerKey), 0) FROM f WHERE NOT c.none AND (CASE WHEN c.ship THEN f.sy ELSE f.oy END) IS NOT DISTINCT FROM c.ty
       AND NOT (c.Ordinal = 1 AND c.Year IS NULL)) AS cnb
  FROM cell AS c
),
m AS (
  SELECT Year, Adjust,
    CASE WHEN Ordinal = 4 THEN CASE WHEN cnb IS NOT NULL THEN amt / cnb END ELSE amt END AS sales,
    CASE WHEN Ordinal = 4 THEN CASE WHEN cnb IS NOT NULL THEN qty / cnb END ELSE qty END AS qty,
    lines,
    CASE WHEN COALESCE(amt, 0) <> 0 THEN (amt - COALESCE(cost, 0)) / amt END AS mpct
  FROM a
)
SELECT * FROM m
WHERE sales IS NOT NULL OR qty IS NOT NULL OR lines IS NOT NULL OR mpct IS NOT NULL
ORDER BY Year NULLS FIRST, Adjust COLLATE en_us
