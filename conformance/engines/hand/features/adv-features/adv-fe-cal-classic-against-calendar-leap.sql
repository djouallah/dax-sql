-- classic SAMEPERIODLASTYEAR of one date: that date a year back, kept if in the table;
-- the calendar's at day granularity: the same position within the previous year of the table
WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
sel AS (SELECT "Date" FROM "Date" WHERE "Date" BETWEEN DATE '2025-02-26' AND DATE '2025-03-01'),
yr AS (SELECT "Year", LAG("Year") OVER (ORDER BY "Year") AS prev FROM (SELECT DISTINCT "Year" FROM "Date")),
dd AS (SELECT d."Date", d."Year", y.prev, ROW_NUMBER() OVER (PARTITION BY d."Year" ORDER BY d."Date") AS pos FROM "Date" d JOIN yr y USING ("Year")),
cl AS (SELECT sel."Date" AS src, t."Date" AS tgt FROM sel JOIN "Date" t ON t."Date" = CAST(sel."Date" - INTERVAL 1 YEAR AS DATE)),
r AS (
  SELECT sel."Date",
    (SELECT SUM(amt) FROM s WHERE s."Date" IN (SELECT tgt FROM cl WHERE cl.src = sel."Date")) AS c_sply,
    (SELECT string_agg(strftime(tgt, '%m-%d'), ',' ORDER BY tgt) FROM cl WHERE cl.src = sel."Date") AS c_dates,
    (SELECT SUM(amt) FROM s WHERE s."Date" IN (
       SELECT t."Date" FROM dd c JOIN dd t ON t."Year" = c.prev AND t.pos = c.pos WHERE c."Date" = sel."Date")) AS cal
  FROM sel
)
SELECT * FROM r WHERE c_sply IS NOT NULL OR c_dates IS NOT NULL OR cal IS NOT NULL ORDER BY "Date"
