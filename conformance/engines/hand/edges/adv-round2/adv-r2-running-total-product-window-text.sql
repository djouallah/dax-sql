-- per product name (one row per name; the blank row merges with the blank name and takes the
-- sales of unknown products): its sales, the sales of every name from the first to it in text
-- order (the blank first, then the empty string), and whether it is blank
WITH n AS (SELECT Product FROM Product UNION SELECT NULL),
s AS (
  SELECT n.Product,
    (SELECT SUM(x.Quantity * x."Unit Price") FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey
     WHERE p.Product IS NOT DISTINCT FROM n.Product) AS amt
  FROM n),
o AS (SELECT *, ROW_NUMBER() OVER (ORDER BY Product COLLATE en_us NULLS FIRST) AS pos FROM s)
SELECT a.Product, a.amt, (SELECT SUM(b.amt) FROM o b WHERE b.pos <= a.pos), a.Product IS NULL AS is_blank
FROM o a
ORDER BY a.pos, is_blank
