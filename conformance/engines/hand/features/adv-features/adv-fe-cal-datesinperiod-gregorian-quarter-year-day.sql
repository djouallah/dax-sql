-- the calendar's DATESINPERIOD: periods of the table counted back from the anchor's (period, position within it);
-- an anchor absent from the table: every date
WITH qs AS (SELECT "Quarter", ROW_NUMBER() OVER (ORDER BY "Quarter") AS qi FROM (SELECT DISTINCT "Quarter" FROM "Date")),
ys AS (SELECT "Year", ROW_NUMBER() OVER (ORDER BY "Year") AS yi FROM (SELECT DISTINCT "Year" FROM "Date")),
dd AS (
  SELECT d."Date", qs.qi, ys.yi,
    ROW_NUMBER() OVER (PARTITION BY d."Quarter" ORDER BY d."Date") AS qpos,
    ROW_NUMBER() OVER (PARTITION BY d."Year" ORDER BY d."Date") AS ypos,
    ROW_NUMBER() OVER (ORDER BY d."Date") AS di
  FROM "Date" d JOIN qs USING ("Quarter") JOIN ys USING ("Year")
),
aq AS (SELECT * FROM dd WHERE "Date" = DATE '2024-12-15'),
ay AS (SELECT * FROM dd WHERE "Date" = DATE '2025-02-01'),
ad AS (SELECT * FROM dd WHERE "Date" = DATE '2025-01-01'),
pq AS (SELECT dd."Date" FROM dd LEFT JOIN aq a ON true WHERE a."Date" IS NULL OR ((dd.qi, dd.qpos) > (a.qi - 1, a.qpos) AND (dd.qi, dd.qpos) <= (a.qi, a.qpos))),
py AS (SELECT dd."Date" FROM dd LEFT JOIN ay a ON true WHERE a."Date" IS NULL OR ((dd.yi, dd.ypos) > (a.yi - 1, a.ypos) AND (dd.yi, dd.ypos) <= (a.yi, a.ypos))),
pd AS (SELECT dd."Date" FROM dd LEFT JOIN ad a ON true WHERE a."Date" IS NULL OR (dd.di > a.di - 10 AND dd.di <= a.di))
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM pq) AS quarter,
  (SELECT NULLIF(COUNT(*), 0) FROM py) AS year,
  (SELECT MIN("Date") FROM py) AS year_first,
  (SELECT NULLIF(COUNT(*), 0) FROM pd) AS days,
  (SELECT SUM("Amount") FROM "Sales" WHERE "Date" IN (SELECT "Date" FROM pd)) AS days_sales
