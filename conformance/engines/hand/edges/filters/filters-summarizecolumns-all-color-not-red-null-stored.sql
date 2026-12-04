-- By Product[Brand] (and Product's blank row, the sales of keys no product has) under the filter of
-- every color but red: a stored NULL color and the blank row's blank are kept (blank <> "Red"); the
-- same filter inside CALCULATE gives the same lines
WITH f AS (
  SELECT p.Brand, p.Color
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
),
g AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
m AS (
  SELECT g.Brand,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.Brand IS NOT DISTINCT FROM g.Brand
       AND lower(COALESCE(f.Color, '')) <> 'red') AS lines
  FROM g
)
SELECT Brand, lines, lines FROM m
WHERE lines IS NOT NULL
ORDER BY Brand IS NOT NULL, Brand COLLATE en_us
