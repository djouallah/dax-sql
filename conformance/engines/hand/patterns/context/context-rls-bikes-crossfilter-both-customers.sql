-- Role Bikes: Category = Bikes filters Subcategory, Product and Sales, not Customer. By country
-- (the Customer blank row too): customer rows; customers with a sales line (twice: the role's
-- filter does not travel back from Sales to Customer through the query's CROSSFILTER); bike lines.
WITH bs AS (
  SELECT s.CustomerKey FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey
  WHERE cat.Category = 'Bikes'),
al AS (SELECT CustomerKey FROM Sales),
cu AS (SELECT CustomerKey, Country FROM Customer UNION ALL SELECT NULL, NULL),
co AS (SELECT DISTINCT Country FROM cu),
m AS (
  SELECT co.Country,
    (SELECT NULLIF(count(*), 0) FROM Customer c WHERE c.Country IS NOT DISTINCT FROM co.Country) AS rws,
    (SELECT NULLIF(count(*), 0) FROM Customer c WHERE c.Country IS NOT DISTINCT FROM co.Country AND c.CustomerKey IN (SELECT CustomerKey FROM al)) AS bc,
    (SELECT NULLIF(count(DISTINCT c.CustomerKey), 0) FROM Customer c WHERE c.Country IS NOT DISTINCT FROM co.Country AND c.CustomerKey IN (SELECT CustomerKey FROM al)) AS bk,
    (SELECT NULLIF(count(*), 0) FROM bs JOIN Customer c ON c.CustomerKey = bs.CustomerKey WHERE c.Country IS NOT DISTINCT FROM co.Country) AS bl
  FROM co)
SELECT * FROM m WHERE rws IS NOT NULL OR bc IS NOT NULL OR bk IS NOT NULL OR bl IS NOT NULL
ORDER BY Country NULLS FIRST
