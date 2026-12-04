-- Role Bikes: Sales holds only bike lines. By country: bike sales, the country's customers
-- (Customer is not secured) and, CROSSFILTER BOTH from Sales, those with sales: the role's filter
-- does not travel the relationship back to Customer, so any sales.
WITH s AS (
  SELECT s.* FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey WHERE c.Category = 'Bikes'),
c AS (SELECT DISTINCT Country FROM Customer)
SELECT c.Country,
  (SELECT sum(s.Quantity * s."Net Price") FROM s JOIN Customer k ON k.CustomerKey = s.CustomerKey WHERE k.Country = c.Country),
  (SELECT count(*) FROM Customer k WHERE k.Country = c.Country),
  (SELECT nullif(count(*), 0) FROM Customer k WHERE k.Country = c.Country AND k.CustomerKey IN (SELECT CustomerKey FROM Sales))
FROM c ORDER BY c.Country
