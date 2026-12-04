-- Every product (and Product's blank row: the Category filter does not limit the group-by column
-- of another table) with Clothing in April 2023: quantity - 4 (blank when unsold or not
-- Clothing), ranked among ALLSELECTED(Product[Product]) = all products and the blank row, a blank
-- comparing as 0.
WITH p AS (SELECT DISTINCT Product FROM Product UNION ALL SELECT NULL),
q AS (SELECT p.Product, sum(s.Quantity) AS q FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d."Year Month" = '2023-04' AND c.Category = 'Clothing' GROUP BY 1),
v AS (SELECT p.Product, q.q - 4 AS delta, coalesce(q.q - 4, 0) AS z FROM p LEFT JOIN q ON q.Product = p.Product)
SELECT a.Product, a.delta,
  1 + (SELECT count(*) FROM v b WHERE b.z > a.z),
  1 + (SELECT count(DISTINCT b.z) FROM v b WHERE b.z > a.z),
  1 + (SELECT count(*) FROM v b WHERE b.z < a.z),
  1 + (SELECT count(DISTINCT b.z) FROM v b WHERE b.z < a.z),
  1 + (SELECT count(DISTINCT b.z) FROM v b WHERE b.z > 0),
  1 + (SELECT count(*) FROM v b WHERE b.z > 0)
FROM v a ORDER BY a.Product NULLS FIRST
