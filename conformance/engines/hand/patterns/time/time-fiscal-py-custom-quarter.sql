-- By fiscal year and quarter: sales, and the sales of the same fiscal months in the previous
-- fiscal year.
WITH g AS (SELECT DISTINCT "Fiscal Year", "Fiscal Quarter" FROM "Date"),
s AS (SELECT d."Fiscal Year", d."Fiscal Month", d."Fiscal Quarter", SUM(s."Quantity" * s."Net Price") AS amt
      FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY ALL),
v AS (
  SELECT g."Fiscal Year", g."Fiscal Quarter",
    (SELECT SUM(amt) FROM s WHERE s."Fiscal Year" = g."Fiscal Year" AND s."Fiscal Quarter" = g."Fiscal Quarter") AS sales,
    (SELECT SUM(amt) FROM s WHERE s."Fiscal Year" = g."Fiscal Year" - 1 AND s."Fiscal Month" IN
       (SELECT "Fiscal Month" FROM "Date" d WHERE d."Fiscal Year" = g."Fiscal Year" AND d."Fiscal Quarter" = g."Fiscal Quarter")) AS py
  FROM g)
SELECT * FROM v WHERE sales IS NOT NULL OR py IS NOT NULL ORDER BY "Fiscal Year", "Fiscal Quarter"
