-- the calendar's DATESINPERIOD: periods of the table counted from the anchor's (period, position within it)
WITH ms AS (SELECT "Month", ROW_NUMBER() OVER (ORDER BY "Month") AS mi FROM (SELECT DISTINCT "Month" FROM "Date")),
dd AS (SELECT d."Date", ms.mi, ROW_NUMBER() OVER (PARTITION BY d."Month" ORDER BY d."Date") AS pos FROM "Date" d JOIN ms USING ("Month")),
ab AS (SELECT mi, pos FROM dd WHERE "Date" = DATE '2025-03-15'),
af AS (SELECT mi, pos FROM dd WHERE "Date" = DATE '2024-12-01'),
-- an anchor absent from the table: back, every date; forward, none
back AS (SELECT dd."Date" FROM dd LEFT JOIN ab ON true WHERE ab.mi IS NULL OR ((dd.mi, dd.pos) > (ab.mi - 3, ab.pos) AND (dd.mi, dd.pos) <= (ab.mi, ab.pos))),
fwd AS (SELECT dd."Date" FROM dd, af WHERE (dd.mi, dd.pos) >= (af.mi, af.pos) AND (dd.mi, dd.pos) < (af.mi + 2, af.pos))
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM back) AS back_dates,
  (SELECT MIN("Date") FROM back) AS back_first,
  (SELECT SUM("Amount") FROM "Sales" WHERE "Date" IN (SELECT "Date" FROM back)) AS back_sales,
  (SELECT NULLIF(COUNT(*), 0) FROM fwd) AS fwd_dates,
  (SELECT MAX("Date") FROM fwd) AS fwd_last
