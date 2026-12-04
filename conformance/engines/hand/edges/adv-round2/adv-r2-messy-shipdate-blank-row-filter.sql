-- Date's blank row: on the ship date it takes blank ship dates and those past the Date table; on
-- the order date nothing. A filter on Sales does not reach Date: VALUES of the date is every date
-- and the blank row
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM Sales WHERE "Ship Date" IS NULL OR "Ship Date" NOT IN (SELECT "Date" FROM "Date")),
  (SELECT NULLIF(COUNT(*), 0) FROM Sales WHERE "Order Date" IS NULL OR "Order Date" NOT IN (SELECT "Date" FROM "Date")),
  (SELECT COUNT(DISTINCT "Date") + 1 FROM "Date"),
  (SELECT NULLIF(COUNT(*), 0) FROM Sales WHERE "Ship Date" IS NULL)
