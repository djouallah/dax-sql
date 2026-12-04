-- 2024's months under the YTD item: target, sales and their ratio from January 1 to the month's
-- end; COUNTROWS(Target) is not a measure: the month's own target rows
WITH ym AS (SELECT DISTINCT "Year Month" AS ym, "Year" AS yr, Month AS mo FROM "Date" WHERE "Year" = 2024),
t AS (SELECT d."Year" AS yr, d.Month AS mo, t.Target FROM Target t JOIN "Date" d ON d."Date" = t."Date"),
s AS (SELECT d."Year" AS yr, d.Month AS mo, s.Quantity * s."Unit Price" AS amt
      FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
m AS (
  SELECT ym.ym,
    (SELECT SUM(Target) FROM t WHERE t.yr = ym.yr AND t.mo <= ym.mo) AS tgt,
    (SELECT SUM(amt) FROM s WHERE s.yr = ym.yr AND s.mo <= ym.mo) AS sales,
    (SELECT NULLIF(COUNT(*), 0) FROM t WHERE t.yr = ym.yr AND t.mo = ym.mo) AS trows
  FROM ym
)
SELECT ym, tgt, sales, CASE WHEN tgt <> 0 THEN sales / tgt END, trows
FROM m
WHERE COALESCE(tgt, sales, trows) IS NOT NULL
ORDER BY ym
