WITH dd AS (SELECT "Date", "Week", ROW_NUMBER() OVER (PARTITION BY "Week" ORDER BY "Date") AS pos, COUNT(*) OVER (PARTITION BY "Week") AS n FROM "Date"),
wk AS (SELECT "Week", LAG("Week") OVER (ORDER BY "Week") AS prev FROM (SELECT DISTINCT "Week" FROM "Date")),
src AS (SELECT dd.*, wk.prev FROM dd JOIN wk USING ("Week") WHERE "Date" BETWEEN DATE '2025-01-09' AND DATE '2025-01-12'),
pairs AS (SELECT c.pos AS spos, c.n AS sn, t."Date" AS td, t.pos AS tpos, t.n AS tn FROM src c JOIN dd t ON t."Week" = c.prev),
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
  (SELECT string_agg(strftime(td, '%m-%d'), ',' ORDER BY td) FROM precise) AS precise,
  (SELECT string_agg(strftime(td, '%m-%d'), ',' ORDER BY td) FROM extending) AS extended,
  (SELECT string_agg(strftime(td, '%m-%d'), ',' ORDER BY td) FROM endaligned) AS endaligned,
  (SELECT string_agg(strftime(td, '%m-%d'), ',' ORDER BY td) FROM precise) AS anchored
