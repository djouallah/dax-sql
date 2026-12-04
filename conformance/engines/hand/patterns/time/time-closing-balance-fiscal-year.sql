-- By fiscal year (June 30 year end): the stock on hand on the fiscal year's last date in the Date
-- table, and the count of snapshots in the fiscal year.
WITH fy AS (SELECT "Fiscal Year", MAX("Date") AS last_day FROM "Date" GROUP BY "Fiscal Year"),
v AS (
  SELECT f."Fiscal Year",
    (SELECT SUM(i."On Hand") FROM "Inventory" i WHERE i."Date" = f.last_day) AS closing,
    (SELECT NULLIF(COUNT(*), 0) FROM "Inventory" i JOIN "Date" d ON d."Date" = i."Date" WHERE d."Fiscal Year" = f."Fiscal Year") AS snaps
  FROM fy f)
SELECT * FROM v WHERE closing IS NOT NULL OR snaps IS NOT NULL ORDER BY "Fiscal Year"
