-- default truncation drops positions past the target month's end; ANCHORED maps each to its last date (a row each)
WITH dd AS (
  SELECT "Date", "Month", ROW_NUMBER() OVER (PARTITION BY "Month" ORDER BY "Date") AS pos, COUNT(*) OVER (PARTITION BY "Month") AS n FROM "Date"
),
months AS (SELECT "Month", LAG("Month") OVER (ORDER BY "Month") AS prev_month FROM (SELECT DISTINCT "Month" FROM "Date")),
src AS (SELECT dd.*, m.prev_month FROM dd JOIN months m USING ("Month") WHERE "Date" BETWEEN DATE '2025-01-01' AND DATE '2025-01-05'),
tgt AS (SELECT * FROM dd WHERE "Month" IN (SELECT prev_month FROM src)),
anchored AS (SELECT t."Date" FROM src s JOIN tgt t ON t.pos = LEAST(s.pos, t.n)),
blanks AS (SELECT t."Date" FROM tgt t WHERE t.pos IN (SELECT pos FROM src))
SELECT
  (SELECT string_agg(strftime("Date", '%m-%d'), ',' ORDER BY "Date") FROM blanks) AS precise,
  (SELECT string_agg(strftime("Date", '%m-%d'), ',' ORDER BY "Date") FROM anchored) AS anchored,
  (SELECT NULLIF(COUNT(*), 0) FROM blanks) AS blanks,
  (SELECT SUM("Amount") FROM "Sales" WHERE "Date" IN (SELECT "Date" FROM blanks)) AS sales
