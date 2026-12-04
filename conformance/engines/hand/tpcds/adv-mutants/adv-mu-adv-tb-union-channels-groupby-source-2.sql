-- DAX compares strings case-insensitively: "store" and "STORE" are one value
WITH u AS (SELECT 'store' AS src FROM store_sales UNION ALL SELECT 'STORE' FROM catalog_sales)
SELECT (SELECT count(DISTINCT lower(src)) FROM u), (SELECT count(DISTINCT lower(src)) FROM u)
