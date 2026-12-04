-- 2023 by Year Month: sales, and all sales (ALLSELECTED of the query's filters clears the year) to the month's last date.
WITH m AS (SELECT "Year Month" AS ym, max(Date) AS last FROM "Date" WHERE Year = 2023 GROUP BY ALL),
r AS (
  SELECT m.ym,
         (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" WHERE d."Year Month" = m.ym AND d.Year = 2023) AS sales,
         (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" WHERE d.Date <= m.last) AS cum
  FROM m)
SELECT * FROM r WHERE sales IS NOT NULL OR cum IS NOT NULL ORDER BY ym
