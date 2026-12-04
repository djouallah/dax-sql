-- Under Color <> "Blue": SUMMARIZE(Product, CategoryKey, Name) and ALLSELECTED of the same hold the
-- non-blue products (a filter on Product's own column leaves its blank row out); running Quantity by
-- Name within each CategoryKey.
WITH rows_ AS (SELECT DISTINCT CategoryKey, Name FROM Product WHERE Color <> 'Blue'),
m AS (SELECT p.CategoryKey, p.Name, sum(s.Qty) AS q FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
      WHERE p.Color <> 'Blue' GROUP BY p.CategoryKey, p.Name),
v AS (SELECT r.CategoryKey, r.Name, m.q FROM rows_ r LEFT JOIN m ON m.Name = r.Name AND m.CategoryKey = r.CategoryKey)
SELECT CategoryKey, Name, sum(q) OVER (PARTITION BY CategoryKey ORDER BY Name ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) FROM v
ORDER BY CategoryKey, Name
