-- Per Year Month: its sales and the running total of all sales up to the month's last date.
WITH m AS (SELECT "Year Month" AS ym, max(Date) AS last FROM "Date" GROUP BY ALL),
r AS (
  SELECT m.ym,
         (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" WHERE d."Year Month" = m.ym) AS sales,
         (SELECT sum(s.Quantity * s."Net Price") FROM Sales s WHERE s."Order Date" <= m.last) AS cum
  FROM m)
SELECT * FROM r WHERE sales IS NOT NULL OR cum IS NOT NULL ORDER BY ym
