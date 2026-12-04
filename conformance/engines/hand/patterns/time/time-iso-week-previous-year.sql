-- By ISO week of ISO year 2024: sales, and the sales of the same ISO week of ISO year 2023.
WITH g AS (SELECT DISTINCT "ISO Year", "ISO Week" FROM "Date" WHERE "ISO Year" = 2024),
s AS (SELECT d."ISO Year", d."ISO Week", SUM(s."Quantity" * s."Net Price") AS amt FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY ALL),
v AS (
  SELECT g."ISO Year", g."ISO Week", c.amt AS sales, p.amt AS py
  FROM g LEFT JOIN s c ON c."ISO Year" = g."ISO Year" AND c."ISO Week" = g."ISO Week"
  LEFT JOIN s p ON p."ISO Year" = g."ISO Year" - 1 AND p."ISO Week" = g."ISO Week")
SELECT * FROM v WHERE sales IS NOT NULL OR py IS NOT NULL ORDER BY "ISO Year", "ISO Week"
