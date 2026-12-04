-- On Direct Lake, the one side of a relationship (Date, Product, Store for Sales) always has its
-- blank row: VALUES counts it whatever the many side holds, DISTINCT counts only the stored keys.
-- The blank row adds one to VALUES unless a stored key is already blank.
SELECT CASE WHEN EXISTS (SELECT 1 FROM "Date" WHERE "Date" IS NULL) THEN 0 ELSE 1 END AS "Date",
       CASE WHEN EXISTS (SELECT 1 FROM Product WHERE ProductKey IS NULL) THEN 0 ELSE 1 END AS Product,
       CASE WHEN EXISTS (SELECT 1 FROM Store WHERE StoreKey IS NULL) THEN 0 ELSE 1 END AS Store
