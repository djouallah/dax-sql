-- Fiscal Year > Fiscal Quarter rows with subtotals and a total: sales; fiscal YTD (fiscal year ending
-- 6/30, from the fiscal year start of the row's last date to that date), twice; and the previous fiscal
-- year's sales over the row's fiscal months.
WITH dd AS (SELECT "Date" AS d, "Fiscal Year" AS fy, "Fiscal Quarter" AS fq, "Fiscal Month" AS fm FROM "Date"),
s AS (SELECT s."Order Date" AS d, d.fy, d.fm, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN dd d ON d.d = s."Order Date"),
rws AS (
  SELECT fy, fq, FALSE AS rt, FALSE AS st, MIN(d) AS lo, MAX(d) AS hi, MAX(fy) AS mfy, list(DISTINCT fm) AS fms FROM dd GROUP BY fy, fq
  UNION ALL SELECT fy, NULL, FALSE, TRUE, MIN(d), MAX(d), MAX(fy), list(DISTINCT fm) FROM dd GROUP BY fy
  UNION ALL SELECT NULL, NULL, TRUE, TRUE, MIN(d), MAX(d), MAX(fy), list(DISTINCT fm) FROM dd
), core AS (
  SELECT r.fy, r.fq, r.rt, r.st,
    (SELECT SUM(amt) FROM s WHERE s.d BETWEEN r.lo AND r.hi AND (r.rt OR s.fy = r.fy)) AS amt,
    (SELECT SUM(amt) FROM s WHERE s.fy = r.mfy AND s.d <= r.hi) AS ytd,
    (SELECT SUM(amt) FROM s WHERE s.fy = r.mfy - 1 AND list_contains(r.fms, s.fm)) AS py
  FROM rws r
)
SELECT fy, fq, rt, st, amt, ytd, ytd, py FROM core
WHERE amt IS NOT NULL OR ytd IS NOT NULL OR py IS NOT NULL
ORDER BY rt DESC, fy, st DESC, fq
