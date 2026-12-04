-- By ISO week of ISO year 2023: sales, and the ISO year's sales up to the week's last date.
WITH w AS (SELECT "ISO Week", MIN("Date") AS lo, MAX("Date") AS hi FROM "Date" WHERE "ISO Year" = 2023 GROUP BY ALL),
v AS (
  SELECT w."ISO Week",
    (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d."ISO Year" = 2023 AND d."ISO Week" = w."ISO Week") AS sales,
    (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d."ISO Year" = 2023 AND d."Date" <= w.hi) AS ytd
  FROM w)
SELECT * FROM v WHERE sales IS NOT NULL OR ytd IS NOT NULL ORDER BY "ISO Week"
