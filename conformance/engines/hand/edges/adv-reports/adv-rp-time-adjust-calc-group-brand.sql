-- Year = 2024; Brand rows (sales of no product or of a product without a brand: the blank Brand)
-- and a grand total; the Adjust items on columns: Current and YTD = sales ordered in 2024 (YTD runs
-- to the last date of 2024), PY = sales ordered in 2023, Shipped = sales shipped in 2024, Per
-- Customer = Sales Amount / distinct non-blank customers (Lines left alone). A cell with both
-- measures blank is not there.
WITH items AS (
  SELECT * FROM (VALUES (0, 'Current'), (1, 'PY'), (2, 'YTD'), (3, 'Shipped'), (4, 'Per Customer')) AS t(Ordinal, Adjust)
), f AS (
  SELECT p.Brand, s.CustomerKey, s.Quantity * s."Unit Price" AS amt, od.Year AS oy, sd.Year AS sy
  FROM Sales AS s
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  LEFT JOIN "Date" AS od ON od."Date" = s."Order Date"
  LEFT JOIN "Date" AS sd ON sd."Date" = s."Ship Date"
), rows_ AS (
  SELECT Brand, false AS tot FROM f GROUP BY Brand
  UNION ALL SELECT NULL, true
), base AS (
  SELECT r.Brand, r.tot,
    SUM(f.amt) FILTER (WHERE f.oy = 2024) AS amt24, COUNT(*) FILTER (WHERE f.oy = 2024) AS lines24,
    SUM(f.amt) FILTER (WHERE f.oy = 2023) AS amt23, COUNT(*) FILTER (WHERE f.oy = 2023) AS lines23,
    SUM(f.amt) FILTER (WHERE f.sy = 2024) AS amts, COUNT(*) FILTER (WHERE f.sy = 2024) AS liness,
    COUNT(DISTINCT f.CustomerKey) FILTER (WHERE f.oy = 2024) AS custs
  FROM rows_ AS r JOIN f ON r.tot OR f.Brand IS NOT DISTINCT FROM r.Brand
  GROUP BY r.Brand, r.tot
), cells AS (
  SELECT b.Brand, b.tot, i.Ordinal, i.Adjust,
    CASE i.Ordinal WHEN 0 THEN b.amt24 WHEN 1 THEN b.amt23 WHEN 2 THEN b.amt24 WHEN 3 THEN b.amts
      ELSE CASE WHEN b.custs = 0 THEN NULL ELSE b.amt24 / b.custs END END AS amount,
    nullif(CASE i.Ordinal WHEN 1 THEN b.lines23 WHEN 3 THEN b.liness ELSE b.lines24 END, 0) AS lines
  FROM base AS b CROSS JOIN items AS i
), core AS (
  SELECT * FROM cells WHERE amount IS NOT NULL OR lines IS NOT NULL
)
SELECT Ordinal, Adjust FROM core GROUP BY Ordinal, Adjust ORDER BY Ordinal, lower(Adjust);
WITH items AS (
  SELECT * FROM (VALUES (0, 'Current'), (1, 'PY'), (2, 'YTD'), (3, 'Shipped'), (4, 'Per Customer')) AS t(Ordinal, Adjust)
), f AS (
  SELECT p.Brand, s.CustomerKey, s.Quantity * s."Unit Price" AS amt, od.Year AS oy, sd.Year AS sy
  FROM Sales AS s
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  LEFT JOIN "Date" AS od ON od."Date" = s."Order Date"
  LEFT JOIN "Date" AS sd ON sd."Date" = s."Ship Date"
), rows_ AS (
  SELECT Brand, false AS tot FROM f GROUP BY Brand
  UNION ALL SELECT NULL, true
), base AS (
  SELECT r.Brand, r.tot,
    SUM(f.amt) FILTER (WHERE f.oy = 2024) AS amt24, COUNT(*) FILTER (WHERE f.oy = 2024) AS lines24,
    SUM(f.amt) FILTER (WHERE f.oy = 2023) AS amt23, COUNT(*) FILTER (WHERE f.oy = 2023) AS lines23,
    SUM(f.amt) FILTER (WHERE f.sy = 2024) AS amts, COUNT(*) FILTER (WHERE f.sy = 2024) AS liness,
    COUNT(DISTINCT f.CustomerKey) FILTER (WHERE f.oy = 2024) AS custs
  FROM rows_ AS r JOIN f ON r.tot OR f.Brand IS NOT DISTINCT FROM r.Brand
  GROUP BY r.Brand, r.tot
), cells AS (
  SELECT b.Brand, b.tot, i.Ordinal, i.Adjust,
    CASE i.Ordinal WHEN 0 THEN b.amt24 WHEN 1 THEN b.amt23 WHEN 2 THEN b.amt24 WHEN 3 THEN b.amts
      ELSE CASE WHEN b.custs = 0 THEN NULL ELSE b.amt24 / b.custs END END AS amount,
    nullif(CASE i.Ordinal WHEN 1 THEN b.lines23 WHEN 3 THEN b.liness ELSE b.lines24 END, 0) AS lines
  FROM base AS b CROSS JOIN items AS i
), core AS (
  SELECT * FROM cells WHERE amount IS NOT NULL OR lines IS NOT NULL
), sec AS (
  SELECT Ordinal, Adjust, row_number() OVER (ORDER BY Ordinal, lower(Adjust)) - 1 AS ix
  FROM (SELECT DISTINCT Ordinal, Adjust FROM core)
)
SELECT c.Brand, c.tot, c.amount, c.lines, sec.ix
FROM core AS c JOIN sec USING (Ordinal, Adjust)
ORDER BY c.tot DESC, lower(c.Brand) NULLS FIRST, sec.ix
