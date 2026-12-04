WITH ys AS (SELECT "Year", ROW_NUMBER() OVER (ORDER BY "Year") AS yi FROM (SELECT DISTINCT "Year" FROM "Date")),
dd AS (SELECT d."Date", ys.yi, ROW_NUMBER() OVER (PARTITION BY d."Year" ORDER BY d."Date") AS pos, COUNT(*) OVER (PARTITION BY d."Year") AS n FROM "Date" d JOIN ys USING ("Year")),
src AS (SELECT * FROM dd WHERE "Date" BETWEEN DATE '2024-02-26' AND DATE '2024-02-29'),
pairs AS (SELECT c.pos AS spos, c.n AS sn, t."Date" AS td, t.pos AS tpos, t.n AS tn FROM src c JOIN dd t ON t.yi = c.yi + 1),
precise AS (SELECT DISTINCT td FROM pairs WHERE tpos = LEAST(spos, tn)),
extending AS (
  SELECT td FROM precise
  UNION SELECT td FROM pairs WHERE EXISTS (SELECT 1 FROM src WHERE pos = n) AND tpos > (SELECT MAX(pos) FROM src)
),
endaligned AS (
  SELECT DISTINCT td FROM pairs WHERE spos < sn AND tpos = LEAST(spos, tn)
  UNION SELECT td FROM pairs WHERE spos = sn AND tpos = tn
)
SELECT
  (SELECT string_agg(strftime(td, '%Y-%m-%d'), ',' ORDER BY td) FROM precise) AS precise,
  (SELECT string_agg(strftime(td, '%Y-%m-%d'), ',' ORDER BY td) FROM extending) AS extended,
  (SELECT string_agg(strftime(td, '%Y-%m-%d'), ',' ORDER BY td) FROM endaligned) AS endaligned
