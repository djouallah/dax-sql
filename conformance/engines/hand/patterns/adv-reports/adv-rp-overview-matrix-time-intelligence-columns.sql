-- Year 2024: Category rows (and a grand total) by the Current, PY, YoY and YoY % items of Sales Amount;
-- PY = 2023; YoY = cur - py when both exist; YoY % = YoY / PY.
WITH s AS (
  SELECT d."Year" AS y, c."Category" AS cat, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
), rws AS (
  SELECT DISTINCT "Category" AS cat, FALSE AS rt FROM Category UNION ALL SELECT NULL, TRUE
), m AS (
  SELECT r.cat, r.rt,
         (SELECT SUM(amt) FROM s WHERE s.y = 2024 AND (r.rt OR s.cat = r.cat)) AS cur,
         (SELECT SUM(amt) FROM s WHERE s.y = 2023 AND (r.rt OR s.cat = r.cat)) AS py
  FROM rws r
), allm AS (
  SELECT cat, rt, 0 AS ord, cur AS v FROM m
  UNION ALL SELECT cat, rt, 1, py FROM m
  UNION ALL SELECT cat, rt, 2, CASE WHEN cur IS NOT NULL AND py IS NOT NULL THEN cur - py END FROM m
  UNION ALL SELECT cat, rt, 3, CASE WHEN cur IS NOT NULL AND py IS NOT NULL AND py <> 0 THEN (cur - py) / py END FROM m
), ti AS (
  SELECT * FROM (VALUES (0, 'Current'), (1, 'PY'), (2, 'YoY'), (3, 'YoY %')) t(ord, name)
), core AS (
  SELECT a.cat, a.rt, a.ord, ti.name, a.v FROM allm a JOIN ti USING (ord) WHERE a.v IS NOT NULL
), sec AS (
  SELECT ord, name, row_number() OVER (ORDER BY ord, name) - 1 AS ix FROM (SELECT DISTINCT ord, name FROM core)
)
SELECT ord, name FROM sec ORDER BY ix;
WITH s AS (
  SELECT d."Year" AS y, c."Category" AS cat, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
), rws AS (
  SELECT DISTINCT "Category" AS cat, FALSE AS rt FROM Category UNION ALL SELECT NULL, TRUE
), m AS (
  SELECT r.cat, r.rt,
         (SELECT SUM(amt) FROM s WHERE s.y = 2024 AND (r.rt OR s.cat = r.cat)) AS cur,
         (SELECT SUM(amt) FROM s WHERE s.y = 2023 AND (r.rt OR s.cat = r.cat)) AS py
  FROM rws r
), allm AS (
  SELECT cat, rt, 0 AS ord, cur AS v FROM m
  UNION ALL SELECT cat, rt, 1, py FROM m
  UNION ALL SELECT cat, rt, 2, CASE WHEN cur IS NOT NULL AND py IS NOT NULL THEN cur - py END FROM m
  UNION ALL SELECT cat, rt, 3, CASE WHEN cur IS NOT NULL AND py IS NOT NULL AND py <> 0 THEN (cur - py) / py END FROM m
), ti AS (
  SELECT * FROM (VALUES (0, 'Current'), (1, 'PY'), (2, 'YoY'), (3, 'YoY %')) t(ord, name)
), core AS (
  SELECT a.cat, a.rt, a.ord, ti.name, a.v FROM allm a JOIN ti USING (ord) WHERE a.v IS NOT NULL
), sec AS (
  SELECT ord, name, row_number() OVER (ORDER BY ord, name) - 1 AS ix FROM (SELECT DISTINCT ord, name FROM core)
)
SELECT c.cat, c.rt, c.v, sec.ix FROM core c JOIN sec USING (ord, name) ORDER BY c.rt DESC, c.cat, sec.ix
