-- CROSSFILTER BOTH: the category's sales lines filter Customer: the customers they reach, their countries.
WITH s AS (
  SELECT c.Category AS cat, sa.CustomerKey, cu.Country
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  JOIN Customer cu ON cu.CustomerKey = sa.CustomerKey)
SELECT cat, count(*), count(DISTINCT CustomerKey), count(DISTINCT CustomerKey), count(DISTINCT CustomerKey),
  string_agg(DISTINCT Country, ', ' ORDER BY Country)
FROM s GROUP BY cat ORDER BY cat
