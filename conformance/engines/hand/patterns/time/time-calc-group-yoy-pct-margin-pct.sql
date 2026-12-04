-- YoY % of Margin %: (Margin % - its previous year) / its previous year, by year and category
-- (Category with its blank row); blank when either year's Margin % is blank.
WITH cats AS (SELECT "Category" FROM "Category" UNION ALL SELECT NULL),
yrs AS (SELECT DISTINCT "Year" FROM "Date"),
s AS (
  SELECT d."Year", c."Category", SUM(s."Quantity" * s."Net Price") AS amt, SUM(s."Quantity" * s."Unit Cost") AS cost
  FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN "Product" p ON p."ProductKey" = s."ProductKey"
  LEFT JOIN "Subcategory" sc ON sc."SubcategoryKey" = p."SubcategoryKey"
  LEFT JOIN "Category" c ON c."CategoryKey" = sc."CategoryKey"
  GROUP BY ALL),
mp AS (SELECT "Year", "Category", CASE WHEN amt <> 0 THEN (amt - cost) / amt END AS m FROM s),
g AS (
  SELECT k."Year", c."Category", cur.m AS cur,
         CASE WHEN EXISTS (SELECT 1 FROM yrs WHERE "Year" = k."Year" - 1) THEN py.m END AS py
  FROM yrs k CROSS JOIN cats c
  LEFT JOIN mp cur ON cur."Year" = k."Year" AND cur."Category" IS NOT DISTINCT FROM c."Category"
  LEFT JOIN mp py ON py."Year" = k."Year" - 1 AND py."Category" IS NOT DISTINCT FROM c."Category"),
v AS (SELECT "Year", "Category", CASE WHEN py <> 0 THEN (cur - py) / py END AS r FROM g)
SELECT * FROM v WHERE r IS NOT NULL ORDER BY "Year", "Category"
