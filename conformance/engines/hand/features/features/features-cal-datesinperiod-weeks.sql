WITH wk AS (SELECT "Week", ROW_NUMBER() OVER (ORDER BY "Week") AS widx FROM (SELECT DISTINCT "Week" FROM "Date")),
dd AS (
  SELECT d."Date", wk.widx, ROW_NUMBER() OVER (PARTITION BY d."Week" ORDER BY d."Date") AS pos
  FROM "Date" d JOIN wk USING ("Week")
),
anchor AS (SELECT widx, pos FROM dd WHERE "Date" = DATE '2025-01-15'),
per AS (
  SELECT dd."Date" FROM dd, anchor a
  WHERE (dd.widx, dd.pos) > (a.widx - 2, a.pos) AND (dd.widx, dd.pos) <= (a.widx, a.pos)
)
SELECT
  (SELECT COUNT(*) FROM per) AS dates,
  (SELECT SUM("Amount") FROM "Sales" WHERE "Date" IN (SELECT "Date" FROM per)) AS sales,
  (SELECT MIN("Date") FROM per) AS first
