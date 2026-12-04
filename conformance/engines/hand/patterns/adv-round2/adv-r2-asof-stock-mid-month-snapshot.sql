-- For each picked date: stock on the last snapshot date on or before it; stock on the date itself
-- (LASTNONBLANK and LASTDATE over a single date).
WITH d(dt) AS (VALUES (DATE '2022-01-15'), (DATE '2022-01-31'), (DATE '2024-03-15'), (DATE '2024-03-31'), (DATE '2024-12-31')),
r AS (SELECT d.dt,
  (SELECT sum("On Hand") FROM Inventory WHERE "Date" = (SELECT max("Date") FROM Inventory WHERE "Date" <= d.dt)) AS as_of,
  (SELECT sum("On Hand") FROM Inventory WHERE "Date" = d.dt) AS soh,
  (SELECT sum("On Hand") FROM Inventory WHERE "Date" = d.dt) AS ld
  FROM d WHERE d.dt IN (SELECT "Date" FROM "Date"))
SELECT * FROM r WHERE as_of IS NOT NULL OR soh IS NOT NULL OR ld IS NOT NULL ORDER BY dt
