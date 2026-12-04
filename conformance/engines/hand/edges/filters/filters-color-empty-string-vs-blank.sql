-- VALUES(Product[Color]): the stored colors, "" and the blank (a stored NULL, with Product's blank
-- row: the sales of keys no product has) kept apart. Color = "", = BLANK() and LEN = 0 each match
-- both "" and the blank and replace the row's color; KEEPFILTERS intersects; == "" matches "" only
WITH f AS (
  SELECT p.Color FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
),
g AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
eq AS (SELECT NULLIF(COUNT(*), 0) AS n FROM f WHERE COALESCE(Color, '') = ''),
strict AS (SELECT NULLIF(COUNT(*), 0) AS n FROM f WHERE Color = '')
SELECT g.Color, g.Color IS NULL,
  (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.Color IS NOT DISTINCT FROM g.Color),
  (SELECT n FROM eq),
  (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.Color IS NOT DISTINCT FROM g.Color AND COALESCE(f.Color, '') = ''),
  (SELECT n FROM strict),
  (SELECT n FROM eq),
  (SELECT n FROM eq)
FROM g
ORDER BY g.Color IS NULL, g.Color COLLATE en_us
