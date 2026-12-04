-- Year rows (with a grand total) by the Time Intelligence items, Margin % and Orders under each item:
-- Current = the row's dates, PY = the same dates a year back, YTD = the year to the row's last date,
-- MAT = the year ending at the row's last date; YoY = cur - py when both exist, YoY % = YoY / PY.
WITH s AS (
  SELECT s."Order Date" AS d, s."Order Number" AS o, s.Quantity * s."Net Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s
), rws AS (
  SELECT "Year" AS yr, FALSE AS rt, MIN("Date") AS lo, MAX("Date") AS hi FROM "Date" GROUP BY "Year"
  UNION ALL SELECT NULL, TRUE, MIN("Date"), MAX("Date") FROM "Date"
), rng AS (
  -- per row and base item, the date range the item filters
  SELECT yr, rt, 0 AS ord, lo, hi FROM rws
  UNION ALL SELECT yr, rt, 1, lo - INTERVAL 1 YEAR, hi - INTERVAL 1 YEAR FROM rws
  UNION ALL SELECT yr, rt, 4, make_date(year(hi), 1, 1), hi FROM rws
  UNION ALL SELECT yr, rt, 5, hi - INTERVAL 1 YEAR + INTERVAL 1 DAY, hi FROM rws
), m AS (
  SELECT r.yr, r.rt, r.ord,
         (SELECT (SUM(amt) - SUM(cost)) / NULLIF(SUM(amt), 0) FROM s WHERE s.d BETWEEN r.lo AND r.hi) AS mp,
         (SELECT CASE WHEN COUNT(*) > 0 THEN COUNT(DISTINCT o) END FROM s WHERE s.d BETWEEN r.lo AND r.hi) AS ord_cnt
  FROM rng r
), allm AS (
  SELECT yr, rt, ord, mp, ord_cnt FROM m
  UNION ALL
  SELECT c.yr, c.rt, 2,
         CASE WHEN c.mp IS NOT NULL AND p.mp IS NOT NULL THEN c.mp - p.mp END,
         CASE WHEN c.ord_cnt IS NOT NULL AND p.ord_cnt IS NOT NULL THEN c.ord_cnt - p.ord_cnt END
  FROM m c JOIN m p ON p.yr IS NOT DISTINCT FROM c.yr AND p.rt = c.rt AND c.ord = 0 AND p.ord = 1
  UNION ALL
  SELECT c.yr, c.rt, 3,
         CASE WHEN c.mp IS NOT NULL AND p.mp IS NOT NULL AND p.mp <> 0 THEN (c.mp - p.mp) / p.mp END,
         CASE WHEN c.ord_cnt IS NOT NULL AND p.ord_cnt IS NOT NULL AND p.ord_cnt <> 0 THEN (c.ord_cnt - p.ord_cnt) / p.ord_cnt END
  FROM m c JOIN m p ON p.yr IS NOT DISTINCT FROM c.yr AND p.rt = c.rt AND c.ord = 0 AND p.ord = 1
), ti AS (
  SELECT * FROM (VALUES (0, 'Current'), (1, 'PY'), (2, 'YoY'), (3, 'YoY %'), (4, 'YTD'), (5, 'MAT')) t(ord, name)
), core AS (
  SELECT a.yr, a.rt, a.ord, ti.name, a.mp, a.ord_cnt FROM allm a JOIN ti USING (ord)
  WHERE a.mp IS NOT NULL OR a.ord_cnt IS NOT NULL
)
SELECT DISTINCT ord, name FROM core ORDER BY ord, name;
WITH s AS (
  SELECT s."Order Date" AS d, s."Order Number" AS o, s.Quantity * s."Net Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s
), rws AS (
  SELECT "Year" AS yr, FALSE AS rt, MIN("Date") AS lo, MAX("Date") AS hi FROM "Date" GROUP BY "Year"
  UNION ALL SELECT NULL, TRUE, MIN("Date"), MAX("Date") FROM "Date"
), rng AS (
  -- per row and base item, the date range the item filters
  SELECT yr, rt, 0 AS ord, lo, hi FROM rws
  UNION ALL SELECT yr, rt, 1, lo - INTERVAL 1 YEAR, hi - INTERVAL 1 YEAR FROM rws
  UNION ALL SELECT yr, rt, 4, make_date(year(hi), 1, 1), hi FROM rws
  UNION ALL SELECT yr, rt, 5, hi - INTERVAL 1 YEAR + INTERVAL 1 DAY, hi FROM rws
), m AS (
  SELECT r.yr, r.rt, r.ord,
         (SELECT (SUM(amt) - SUM(cost)) / NULLIF(SUM(amt), 0) FROM s WHERE s.d BETWEEN r.lo AND r.hi) AS mp,
         (SELECT CASE WHEN COUNT(*) > 0 THEN COUNT(DISTINCT o) END FROM s WHERE s.d BETWEEN r.lo AND r.hi) AS ord_cnt
  FROM rng r
), allm AS (
  SELECT yr, rt, ord, mp, ord_cnt FROM m
  UNION ALL
  SELECT c.yr, c.rt, 2,
         CASE WHEN c.mp IS NOT NULL AND p.mp IS NOT NULL THEN c.mp - p.mp END,
         CASE WHEN c.ord_cnt IS NOT NULL AND p.ord_cnt IS NOT NULL THEN c.ord_cnt - p.ord_cnt END
  FROM m c JOIN m p ON p.yr IS NOT DISTINCT FROM c.yr AND p.rt = c.rt AND c.ord = 0 AND p.ord = 1
  UNION ALL
  SELECT c.yr, c.rt, 3,
         CASE WHEN c.mp IS NOT NULL AND p.mp IS NOT NULL AND p.mp <> 0 THEN (c.mp - p.mp) / p.mp END,
         CASE WHEN c.ord_cnt IS NOT NULL AND p.ord_cnt IS NOT NULL AND p.ord_cnt <> 0 THEN (c.ord_cnt - p.ord_cnt) / p.ord_cnt END
  FROM m c JOIN m p ON p.yr IS NOT DISTINCT FROM c.yr AND p.rt = c.rt AND c.ord = 0 AND p.ord = 1
), ti AS (
  SELECT * FROM (VALUES (0, 'Current'), (1, 'PY'), (2, 'YoY'), (3, 'YoY %'), (4, 'YTD'), (5, 'MAT')) t(ord, name)
), core AS (
  SELECT a.yr, a.rt, a.ord, ti.name, a.mp, a.ord_cnt FROM allm a JOIN ti USING (ord)
  WHERE a.mp IS NOT NULL OR a.ord_cnt IS NOT NULL
)
, sec AS (SELECT ord, name, row_number() OVER (ORDER BY ord, name) - 1 AS ix FROM (SELECT DISTINCT ord, name FROM core))
SELECT c.yr, c.rt, c.mp, c.ord_cnt, sec.ix FROM core c JOIN sec USING (ord, name)
ORDER BY c.rt DESC, c.yr, sec.ix
