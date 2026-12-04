-- By 'Date'[Year] x 'Date'[YearMonth] (with Date's blank row, sorting first): Sales Amount, and
-- sums over WINDOWs of the months in order: from the first month to this one, the same restarting
-- each year, and the last three months. Each window month's sales are taken under the row's Year
-- filter too, which the window over YearMonth alone leaves in place: only that year's months count.
WITH m AS (SELECT DISTINCT Year, YearMonth FROM "Date" UNION ALL SELECT NULL, NULL),
v AS (
  SELECT m.Year, m.YearMonth,
    (SELECT SUM(x.Quantity * x."Unit Price") FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Order Date"
       WHERE d.YearMonth IS NOT DISTINCT FROM m.YearMonth) AS sales,
    ROW_NUMBER() OVER (ORDER BY m.YearMonth NULLS FIRST) AS pos
  FROM m),
r AS (
  SELECT a.Year, a.YearMonth, a.sales,
    (SELECT SUM(b.sales) FROM v b WHERE b.pos <= a.pos AND b.Year IS NOT DISTINCT FROM a.Year) AS run,
    (SELECT SUM(b.sales) FROM v b WHERE b.pos <= a.pos AND b.Year IS NOT DISTINCT FROM a.Year) AS runy,
    (SELECT SUM(b.sales) FROM v b WHERE b.pos BETWEEN a.pos - 2 AND a.pos AND b.Year IS NOT DISTINCT FROM a.Year) AS mov
  FROM v a)
SELECT * FROM r
WHERE sales IS NOT NULL OR run IS NOT NULL OR runy IS NOT NULL OR mov IS NOT NULL
ORDER BY YearMonth NULLS FIRST
