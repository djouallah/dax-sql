-- Per category (blank row included): returns in DATESINPERIOD(2023-10-17, -12 months), within PARALLELPERIOD(-1 quarter)
-- of all dates; top 3 by it desc, category asc.
WITH cats AS (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL),
pp AS (SELECT "Date" FROM "Date" WHERE "Date" BETWEEN (SELECT date_trunc('quarter', min("Date")) - INTERVAL 3 MONTH FROM "Date")
                                    AND (SELECT date_trunc('quarter', max("Date")) - INTERVAL 1 DAY FROM "Date")),
dp AS (SELECT "Date" FROM "Date" WHERE "Date" > DATE '2023-10-17' - INTERVAL 12 MONTH AND "Date" <= DATE '2023-10-17'),
r AS (SELECT c.Category,
  (SELECT sum(x.ReturnQty) FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey JOIN Category k ON k.CategoryKey = p.CategoryKey
   WHERE k.Category IS NOT DISTINCT FROM c.Category AND x."Date" IN (SELECT "Date" FROM dp)) AS m0
  FROM cats c)
SELECT * FROM r ORDER BY m0 DESC NULLS LAST, Category ASC NULLS FIRST LIMIT 3
