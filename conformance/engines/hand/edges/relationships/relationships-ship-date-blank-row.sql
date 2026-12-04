-- Date's blank row: through Order Date the lines whose order date Date lacks; through Ship Date
-- (USERELATIONSHIP) the NULL ship dates and those past the table
WITH s AS (
  SELECT s.*, s.Quantity * s."Unit Price" AS amt, od."Year" AS oy, od."Date" AS odk, sd."Year" AS sy, sd."Date" AS sdk
  FROM Sales s
  LEFT JOIN "Date" od ON od."Date" = s."Order Date"
  LEFT JOIN "Date" sd ON sd."Date" = s."Ship Date"
)
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE odk IS NULL),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE sdk IS NULL),
  (SELECT SUM(amt) FROM s WHERE sdk IS NULL),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE oy = 2024),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE sy = 2024),
  (SELECT COUNT(DISTINCT "Date") + 1 FROM "Date"),
  (SELECT COUNT(DISTINCT "Date") + 1 FROM "Date")
