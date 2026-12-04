-- by Product[Brand] (Product's blank row, for sales of unknown products, in the blank brand); the
-- brand's sales filter Customer both ways: the customers with sales of the brand; VALUES adds
-- Customer's blank row when some of them have an unknown or blank customer key; the fact's keys
-- counted with and without the blank one
WITH f AS (
  SELECT p.Brand, x.CustomerKey AS fk, c.CustomerKey AS ck
  FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey
  LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey)
SELECT Brand,
  NULLIF(COUNT(DISTINCT ck), 0),
  NULLIF(COUNT(DISTINCT ck) + CASE WHEN bool_or(ck IS NULL) THEN 1 ELSE 0 END, 0),
  NULLIF(COUNT(DISTINCT ck), 0),
  COUNT(DISTINCT fk) + CASE WHEN bool_or(fk IS NULL) THEN 1 ELSE 0 END,
  NULLIF(COUNT(DISTINCT fk), 0)
FROM f GROUP BY Brand
ORDER BY Brand COLLATE en_us NULLS FIRST
