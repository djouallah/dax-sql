WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
ys AS (SELECT "Year", ROW_NUMBER() OVER (ORDER BY "Year") AS yi FROM (SELECT DISTINCT "Year" FROM "Date")),
dd AS (SELECT d."Date", ys.yi, ROW_NUMBER() OVER (PARTITION BY d."Year" ORDER BY d."Date") AS pos, COUNT(*) OVER (PARTITION BY d."Year") AS n FROM "Date" d JOIN ys USING ("Year")),
src AS (SELECT * FROM dd WHERE "Date" BETWEEN DATE '2025-02-24' AND DATE '2025-03-02'),
pairs AS (SELECT c.pos AS spos, c.n AS sn, t."Date" AS td, t.pos AS tpos, t.n AS tn FROM src c JOIN dd t ON t.yi = c.yi - 1),
precise AS (SELECT DISTINCT td FROM pairs WHERE tpos = LEAST(spos, tn)),
endaligned AS (
  SELECT DISTINCT td FROM pairs WHERE spos < sn AND tpos = LEAST(spos, tn)
  UNION SELECT td FROM pairs WHERE spos = sn AND tpos = tn
)
SELECT
  (SELECT string_agg(strftime(td, '%Y-%m-%d'), ',' ORDER BY td) FROM precise) AS precise,
  (SELECT string_agg(strftime(td, '%Y-%m-%d'), ',' ORDER BY td) FROM endaligned) AS endaligned,
  (SELECT SUM(amt) FROM s WHERE "Date" IN (SELECT td FROM precise)) AS sales_precise,
  (SELECT SUM(amt) FROM s WHERE "Date" IN (SELECT td FROM endaligned)) AS sales_endaligned
