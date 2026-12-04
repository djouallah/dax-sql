-- By month of 2023: orders ordered in it, orders delivered in it, and orders with a line both
-- ordered and delivered in it.
WITH m AS (SELECT DISTINCT "Year Month" FROM "Date" WHERE "Year" = 2023),
v AS (
  SELECT m."Year Month",
    (SELECT NULLIF(COUNT(DISTINCT s."Order Number"), 0) FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d."Year Month" = m."Year Month") AS o,
    (SELECT NULLIF(COUNT(DISTINCT s."Order Number"), 0) FROM "Sales" s JOIN "Date" d ON d."Date" = s."Delivery Date" WHERE d."Year Month" = m."Year Month") AS dl,
    (SELECT NULLIF(COUNT(DISTINCT s."Order Number"), 0) FROM "Sales" s JOIN "Date" d ON d."Date" = s."Delivery Date" JOIN "Date" od ON od."Date" = s."Order Date"
      WHERE d."Year Month" = m."Year Month" AND od."Year Month" = m."Year Month") AS od
  FROM m)
SELECT * FROM v WHERE o IS NOT NULL OR dl IS NOT NULL OR od IS NOT NULL ORDER BY "Year Month"
