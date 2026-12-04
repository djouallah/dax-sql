-- Quantity redefined in the query as twice the quantity; the model's Return Rate keeps the model's
-- Quantity. By category.
WITH q AS (SELECT p.CategoryKey, sum(s.Qty) AS q FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY ALL),
rt AS (SELECT p.CategoryKey, sum(r.ReturnQty) AS r FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey GROUP BY ALL),
g AS (SELECT c.Category, q.q, rt.r FROM Category c LEFT JOIN q USING (CategoryKey) LEFT JOIN rt USING (CategoryKey))
SELECT Category, r / q, q * 2, r FROM g WHERE q IS NOT NULL OR r IS NOT NULL ORDER BY Category
