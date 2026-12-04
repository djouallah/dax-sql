-- by Product[Brand] with a total: the blank brand holds the product without a brand and Product's
-- blank row (sales of unknown and blank product keys); VALUES of the key counts the blank row, the
-- fact's distinct keys count the blank key as one
WITH s AS (SELECT p.Brand, x.ProductKey AS fk FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey),
pr AS (SELECT Brand, ProductKey, false AS blank_row FROM Product UNION ALL SELECT NULL, NULL, true),
g AS (SELECT DISTINCT Brand, false AS total FROM pr UNION ALL SELECT NULL, true),
m AS (
  SELECT g.Brand, g.total,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE g.total OR s.Brand IS NOT DISTINCT FROM g.Brand) AS lines,
    (SELECT NULLIF(COUNT(*), 0) FROM pr WHERE NOT blank_row AND (g.total OR pr.Brand IS NOT DISTINCT FROM g.Brand)) AS products,
    (SELECT NULLIF(COUNT(*), 0) FROM pr WHERE g.total OR pr.Brand IS NOT DISTINCT FROM g.Brand) AS product_values,
    (SELECT NULLIF(COUNT(DISTINCT fk) + CASE WHEN bool_or(fk IS NULL) THEN 1 ELSE 0 END, 0) FROM s WHERE g.total OR s.Brand IS NOT DISTINCT FROM g.Brand) AS fact_keys
  FROM g)
SELECT * FROM m WHERE lines IS NOT NULL OR products IS NOT NULL OR product_values IS NOT NULL OR fact_keys IS NOT NULL
ORDER BY total, Brand COLLATE en_us NULLS FIRST
