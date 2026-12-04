-- Basket matrix Country x Year under Category = Accessories: orders, orders that also hold a Bikes line
-- (in the same country and year scope), and their ratio.
WITH f AS (
  SELECT s."Order Number" AS o, c.Country AS country, d.Year AS y, cat.Category AS cat
  FROM Sales s JOIN Customer c USING (CustomerKey) JOIN "Date" d ON d."Date" = s."Order Date"
  JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN Category cat ON cat.CategoryKey = sc.CategoryKey),
core AS (
  SELECT country, grouping(country) = 1 AS t0, y, grouping(y) = 1 AS t1,
         count(DISTINCT o) FILTER (WHERE cat = 'Accessories') AS orders,
         count(DISTINCT o) FILTER (WHERE cat = 'Accessories' AND o IN (SELECT o FROM f f2 WHERE f2.cat = 'Bikes')) AS bike
  FROM f GROUP BY GROUPING SETS ((country, y), (country), (y), ())),
c2 AS (SELECT country, t0, y, t1, orders, nullif(bike, 0) AS bike, bike / orders AS pct FROM core WHERE orders > 0),
sec AS (SELECT y, t1, row_number() OVER (ORDER BY t1, y) - 1 AS ix FROM (SELECT DISTINCT y, t1 FROM c2))
SELECT y, t1 FROM sec ORDER BY ix;
WITH f AS (
  SELECT s."Order Number" AS o, c.Country AS country, d.Year AS y, cat.Category AS cat
  FROM Sales s JOIN Customer c USING (CustomerKey) JOIN "Date" d ON d."Date" = s."Order Date"
  JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN Category cat ON cat.CategoryKey = sc.CategoryKey),
core AS (
  SELECT country, grouping(country) = 1 AS t0, y, grouping(y) = 1 AS t1,
         count(DISTINCT o) FILTER (WHERE cat = 'Accessories') AS orders,
         count(DISTINCT o) FILTER (WHERE cat = 'Accessories' AND o IN (SELECT o FROM f f2 WHERE f2.cat = 'Bikes')) AS bike
  FROM f GROUP BY GROUPING SETS ((country, y), (country), (y), ())),
c2 AS (SELECT country, t0, y, t1, orders, nullif(bike, 0) AS bike, bike / orders AS pct FROM core WHERE orders > 0),
sec AS (SELECT y, t1, row_number() OVER (ORDER BY t1, y) - 1 AS ix FROM (SELECT DISTINCT y, t1 FROM c2))
SELECT c2.country, c2.t0, c2.orders, c2.bike, CASE WHEN c2.bike IS NULL THEN NULL ELSE c2.pct END, sec.ix
FROM c2 JOIN sec ON sec.y IS NOT DISTINCT FROM c2.y AND sec.t1 = c2.t1
ORDER BY c2.t0 DESC, c2.country, sec.ix
