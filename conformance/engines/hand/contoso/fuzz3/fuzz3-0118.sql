-- Category filtered to Clothing (both filters), which does not narrow the grouped Product columns.
-- Per (name, price) of Product (blank row too) x quarter
-- (blank row too): m0 counts names whose filter context holds more than one category with
-- MIN(Sales[Qty]) > 1 (VALUES(Category) holds Clothing only); m1 All Sales (ALL(Sales)).
WITH cat AS (SELECT CategoryKey, Category FROM Category WHERE Category IN ('zz-none', 'Clothing') AND Category IN ('Clothing')),
np AS (SELECT DISTINCT Name, Price FROM Product UNION ALL SELECT NULL, NULL),
q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
x AS (SELECT p.Name, p.Price, p.CategoryKey, d.Quarter, s.Qty FROM Sales s JOIN Product p USING (ProductKey) JOIN "Date" d ON d."Date" = s.OrderDate),
r AS (SELECT np.Name, np.Price, q.Quarter,
  CASE WHEN (SELECT count(*) FROM cat WHERE (SELECT min(Qty) FROM x WHERE x.Name IS NOT DISTINCT FROM np.Name AND x.Price IS NOT DISTINCT FROM np.Price
               AND x.Quarter IS NOT DISTINCT FROM q.Quarter AND x.CategoryKey IN (SELECT CategoryKey FROM cat)) > 1) > 1 THEN 1 END AS m0,
  (SELECT sum(Amount) FROM Sales) AS m1
  FROM np, q)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
