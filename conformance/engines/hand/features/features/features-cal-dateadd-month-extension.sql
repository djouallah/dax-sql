WITH dd AS (
  SELECT "Date", "Month",
    ROW_NUMBER() OVER (PARTITION BY "Month" ORDER BY "Date") AS pos,
    COUNT(*) OVER (PARTITION BY "Month") AS n
  FROM "Date"
),
months AS (SELECT "Month", LEAD("Month") OVER (ORDER BY "Month") AS next_month FROM (SELECT DISTINCT "Month" FROM "Date")),
src AS (
  SELECT dd.*, m.next_month FROM dd JOIN months m USING ("Month")
  WHERE "Date" BETWEEN DATE '2024-02-26' AND DATE '2024-02-29'
),
tgt AS (SELECT * FROM dd WHERE "Month" IN (SELECT next_month FROM src)),
precise AS (SELECT "Date" FROM tgt WHERE pos IN (SELECT pos FROM src)),
extended AS (
  SELECT "Date" FROM precise
  UNION
  SELECT "Date" FROM tgt WHERE EXISTS (SELECT 1 FROM src WHERE pos = n) AND pos > (SELECT MAX(pos) FROM src)
),
endaligned AS (
  SELECT "Date" FROM tgt WHERE pos IN (SELECT pos FROM src WHERE pos < n)
  UNION
  SELECT "Date" FROM tgt WHERE pos = n AND EXISTS (SELECT 1 FROM src WHERE pos = n)
)
SELECT
  (SELECT string_agg(strftime("Date", '%m-%d'), ',' ORDER BY "Date") FROM precise) AS precise,
  (SELECT string_agg(strftime("Date", '%m-%d'), ',' ORDER BY "Date") FROM extended) AS extended,
  (SELECT string_agg(strftime("Date", '%m-%d'), ',' ORDER BY "Date") FROM endaligned) AS endaligned
