WITH m AS (SELECT "Month", LAG("Month") OVER (ORDER BY "Month") AS prev, LEAD("Month") OVER (ORDER BY "Month") AS nxt FROM (SELECT DISTINCT "Month" FROM "Date")),
c AS (SELECT * FROM m WHERE "Month" = 202501)
SELECT
  (SELECT COUNT(*) FROM "Date" WHERE "Month" = (SELECT prev FROM c)) AS prev_dates,
  (SELECT SUM(x."Amount") FROM "Sales" x JOIN "Date" d USING ("Date") WHERE d."Month" = (SELECT prev FROM c)) AS prev_sales,
  (SELECT COUNT(*) FROM "Date" WHERE "Month" = (SELECT nxt FROM c)) AS next_dates,
  (SELECT SUM(x."Amount") FROM "Sales" x JOIN "Date" d USING ("Date") WHERE d."Month" = (SELECT nxt FROM c)) AS next_sales
