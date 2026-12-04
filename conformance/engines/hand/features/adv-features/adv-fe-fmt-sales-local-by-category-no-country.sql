-- Sales Local formatted by Category: no single country in the filter, the default format;
-- under France, the euro format. FORMAT of a blank gives "", so the blank row of Product has a row
WITH c AS (SELECT "Category" FROM "Product" UNION SELECT NULL),
a AS (SELECT p."Category", sum(s."Amount") AS amt FROM "Sales" s LEFT JOIN "Product" p USING ("ProductKey") GROUP BY ALL)
SELECT c."Category", CASE WHEN a.amt IS NULL THEN '' ELSE format('{:,.2f}', round(a.amt, 2)::DOUBLE) END
FROM c LEFT JOIN a ON a."Category" IS NOT DISTINCT FROM c."Category" ORDER BY c."Category" NULLS FIRST;
WITH c AS (SELECT "Category" FROM "Product" UNION SELECT NULL),
a AS (SELECT p."Category", sum(s."Amount") AS amt FROM "Sales" s LEFT JOIN "Product" p USING ("ProductKey")
      JOIN "Store" st USING ("StoreKey") WHERE st."Country" = 'France' GROUP BY ALL)
SELECT c."Category", CASE WHEN a.amt IS NULL THEN '' ELSE format('{:,.2f}', round(a.amt, 2)::DOUBLE) || ' €' END
FROM c LEFT JOIN a ON a."Category" IS NOT DISTINCT FROM c."Category" ORDER BY c."Category" NULLS FIRST
