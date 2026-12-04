-- Every category and product (each table's blank row included; the text measure is never blank, so
-- every combination stays): the product's sales in the category, and every product's (blank row
-- first) "name=sales" in that category, sorted by name, sales formatted 0.00 (blank: empty).
WITH k AS (SELECT Category FROM Category UNION ALL SELECT NULL),
p AS (SELECT DISTINCT Product FROM Product UNION ALL SELECT NULL),
s AS (
  SELECT k.Category, p.Product, sum(x.Quantity * x."Net Price") AS amt
  FROM Sales x JOIN Product p ON p.ProductKey = x.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category k ON k.CategoryKey = sc.CategoryKey GROUP BY ALL),
t AS (SELECT k.Category, p.Product, s.amt FROM k, p LEFT JOIN s ON s.Category IS NOT DISTINCT FROM k.Category AND s.Product IS NOT DISTINCT FROM p.Product),
c AS (
  SELECT Category, string_agg(coalesce(Product, '') || '=' || coalesce(printf('%.2f', round(amt::DECIMAL(38, 8), 2)), ''), ';'
           ORDER BY Product COLLATE en_us NULLS FIRST) AS txt
  FROM t GROUP BY Category)
SELECT t.Category, t.Product, t.amt, c.txt FROM t JOIN c ON c.Category IS NOT DISTINCT FROM t.Category
ORDER BY t.Category COLLATE en_us NULLS FIRST, t.Product COLLATE en_us NULLS FIRST
