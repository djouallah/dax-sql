-- ISO years 2023 and 2024, ISO weeks 1 to 8: ISO Year > ISO Week rows with subtotals and a total:
-- sales; sales of the row's last ISO year from its start to the row's last date; sales of the ISO
-- year before over the row's ISO weeks.
WITH dd AS (SELECT "Date" AS d, "ISO Year" AS iy, "ISO Week" AS iw FROM "Date"),
s AS (SELECT s."Order Date" AS d, d.iy, d.iw, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN dd d ON d.d = s."Order Date"),
sel AS (SELECT * FROM dd WHERE iy IN (2023, 2024) AND iw BETWEEN 1 AND 8),
rws AS (
  SELECT iy, iw, FALSE AS rt, FALSE AS st, MAX(d) AS hi, MAX(iy) AS my, list(DISTINCT iw) AS ws, list(DISTINCT iy) AS ys FROM sel GROUP BY iy, iw
  UNION ALL SELECT iy, NULL, FALSE, TRUE, MAX(d), MAX(iy), list(DISTINCT iw), list(DISTINCT iy) FROM sel GROUP BY iy
  UNION ALL SELECT NULL, NULL, TRUE, TRUE, MAX(d), MAX(iy), list(DISTINCT iw), list(DISTINCT iy) FROM sel
), core AS (
  SELECT r.iy, r.iw, r.rt, r.st,
    (SELECT SUM(amt) FROM s WHERE list_contains(r.ys, s.iy) AND list_contains(r.ws, s.iw)) AS amt,
    (SELECT SUM(amt) FROM s WHERE s.iy = r.my AND s.d <= r.hi) AS ytd,
    (SELECT SUM(amt) FROM s WHERE s.iy = r.my - 1 AND list_contains(r.ws, s.iw)) AS py
  FROM rws r
)
SELECT iy, iw, rt, st, amt, ytd, py FROM core
WHERE amt IS NOT NULL OR ytd IS NOT NULL OR py IS NOT NULL
ORDER BY rt DESC, iy, st DESC, iw
