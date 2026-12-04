-- France and the United States (literals matched without case): sales, bike sales, customers in
-- Paris or Lyon, the Bikes key, and whether the country is France.
WITH c AS (SELECT DISTINCT Country FROM Customer WHERE lower(Country) IN ('france', 'united states')),
s AS (
  SELECT k.Country, c.Category, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey)
SELECT c.Country,
  (SELECT sum(amt) FROM s WHERE s.Country = c.Country),
  (SELECT sum(amt) FROM s WHERE s.Country = c.Country AND lower(s.Category) = 'bikes'),
  (SELECT nullif(count(*), 0) FROM Customer k WHERE k.Country = c.Country AND lower(k.City) IN ('paris', 'lyon')),
  (SELECT CategoryKey FROM Category WHERE lower(Category) = 'bikes'),
  CASE WHEN lower(c.Country) = 'france' THEN 1 ELSE 0 END
FROM c ORDER BY c.Country
