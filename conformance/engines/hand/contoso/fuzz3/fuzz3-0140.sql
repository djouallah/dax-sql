-- Per year (blank row included), under color Black and the first category counted down: 0 when no
-- such sale that year, else the black products of that category.
WITH y AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
cat AS (SELECT CategoryKey FROM (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL)
  ORDER BY Category DESC NULLS LAST LIMIT 1)
SELECT y."Year",
  CASE WHEN (SELECT max(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate
             WHERE p.Color = 'Black' AND p.CategoryKey = (SELECT CategoryKey FROM cat) AND d."Year" = y."Year") IS NULL THEN 0
    ELSE (SELECT NULLIF(count(*), 0) FROM Product p WHERE p.Color = 'Black' AND p.CategoryKey = (SELECT CategoryKey FROM cat)) END AS m0
FROM y
