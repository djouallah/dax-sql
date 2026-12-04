-- Year = 2022 and Year Month in (2022-12, 2023-01) auto-exist into the (Year, Year Month) pairs
-- that exist: removing the Year filter leaves the Year Month values of those pairs.
-- Category has its blank row (one side of Subcategory and Budget).
WITH ym AS (SELECT DISTINCT "Year Month" FROM "Date" WHERE "Year" = 2022 AND "Year Month" IN ('2022-12', '2023-01')),
cats AS (SELECT "Category" FROM "Category" UNION ALL SELECT NULL),
s AS (
  SELECT c."Category", SUM(s."Quantity" * s."Net Price") AS amt
  FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN "Product" p ON p."ProductKey" = s."ProductKey"
  LEFT JOIN "Subcategory" sc ON sc."SubcategoryKey" = p."SubcategoryKey"
  LEFT JOIN "Category" c ON c."CategoryKey" = sc."CategoryKey"
  WHERE d."Year" = 2022 AND d."Year Month" IN ('2022-12', '2023-01')
  GROUP BY c."Category"),
s2 AS (
  SELECT c."Category", SUM(s."Quantity" * s."Net Price") AS amt
  FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN "Product" p ON p."ProductKey" = s."ProductKey"
  LEFT JOIN "Subcategory" sc ON sc."SubcategoryKey" = p."SubcategoryKey"
  LEFT JOIN "Category" c ON c."CategoryKey" = sc."CategoryKey"
  WHERE d."Year Month" IN (SELECT "Year Month" FROM ym)
  GROUP BY c."Category"),
m AS (SELECT NULLIF(COUNT(*), 0) AS n FROM ym)
SELECT k."Category", s.amt, s2.amt, m.n
FROM cats k CROSS JOIN m
LEFT JOIN s ON s."Category" IS NOT DISTINCT FROM k."Category"
LEFT JOIN s2 ON s2."Category" IS NOT DISTINCT FROM k."Category"
WHERE s.amt IS NOT NULL OR s2.amt IS NOT NULL OR m.n IS NOT NULL
ORDER BY k."Category" NULLS FIRST
