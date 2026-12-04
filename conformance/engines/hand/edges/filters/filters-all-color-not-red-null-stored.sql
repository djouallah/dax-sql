-- By Product[Product] (Product's names and its blank row, which takes the sales of keys no product
-- has): lines, and lines whose color is not red three ways, which all replace the color filter with
-- every color but red, the blank row's and a stored NULL kept (blank <> "Red")
WITH f AS (
  SELECT p.Product, p.Color, p.ProductKey IS NULL AS blank_row
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
),
g AS (SELECT DISTINCT Product FROM Product UNION SELECT NULL),
m AS (
  SELECT g.Product,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.Product IS NOT DISTINCT FROM g.Product) AS lines,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.Product IS NOT DISTINCT FROM g.Product
       AND lower(COALESCE(f.Color, '')) <> 'red') AS not_red
  FROM g
)
SELECT Product, lines, not_red, not_red, not_red FROM m
WHERE lines IS NOT NULL OR not_red IS NOT NULL
ORDER BY Product IS NOT NULL, Product COLLATE en_us
