-- On a Direct Lake model each table on the one side of a relationship (Sales -> Product, Customer,
-- Store, Date; Store -> Country; Country -> Region) has its blank row: VALUES counts it, DISTINCT
-- does not, unless the column already holds a blank (then both count the one blank).
WITH c AS (
  SELECT 'Product' AS t, count(DISTINCT Brand) AS n, bool_or(Brand IS NULL) AS has_blank FROM Product
  UNION ALL SELECT 'Customer', count(DISTINCT CustomerKey), bool_or(CustomerKey IS NULL) FROM Customer
  UNION ALL SELECT 'Store', count(DISTINCT StoreKey), bool_or(StoreKey IS NULL) FROM Store
  UNION ALL SELECT 'Country', count(DISTINCT CountryKey), bool_or(CountryKey IS NULL) FROM Country
  UNION ALL SELECT 'Region', count(DISTINCT RegionKey), bool_or(RegionKey IS NULL) FROM Region
  UNION ALL SELECT 'Date', count(DISTINCT "Date"), bool_or("Date" IS NULL) FROM "Date"),
d AS (  -- VALUES - DISTINCT: the blank row, when the column has no blank of its own
  SELECT t, CASE WHEN has_blank THEN 0 ELSE 1 END AS diff FROM c)
SELECT max(diff) FILTER (t = 'Product'), max(diff) FILTER (t = 'Customer'), max(diff) FILTER (t = 'Store'),
       max(diff) FILTER (t = 'Country'), max(diff) FILTER (t = 'Region'), max(diff) FILTER (t = 'Date')
FROM d
