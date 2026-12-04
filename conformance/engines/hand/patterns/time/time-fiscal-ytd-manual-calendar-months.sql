-- By month of 2023: sales of the month's fiscal year up to the month's last date.
WITH m AS (SELECT "Year Month", MAX("Fiscal Year") AS fy, MAX("Date") AS hi FROM "Date" WHERE "Year" = 2023 GROUP BY ALL),
v AS (
  SELECT m."Year Month",
    (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date"
     WHERE d."Fiscal Year" = m.fy AND d."Date" <= m.hi) AS ytd
  FROM m)
SELECT * FROM v WHERE ytd IS NOT NULL ORDER BY "Year Month"
