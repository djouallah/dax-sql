-- Per (color, name) of Product (blank row too) x category (blank row too): orders, and the customer
-- count (never blank, Customer unfiltered).
WITH pn AS (SELECT DISTINCT Color, Name FROM Product UNION ALL SELECT NULL, NULL),
ca AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
r AS (SELECT pn.Color, ca.Category, pn.Name,
  (SELECT nullif(count(*), 0) FROM Sales s JOIN Product p USING (ProductKey)
    WHERE p.Color IS NOT DISTINCT FROM pn.Color AND p.Name IS NOT DISTINCT FROM pn.Name AND p.CategoryKey IS NOT DISTINCT FROM ca.CategoryKey) AS m0,
  (SELECT nullif(count(*), 0) FROM Customer) AS m1
  FROM pn, ca)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
