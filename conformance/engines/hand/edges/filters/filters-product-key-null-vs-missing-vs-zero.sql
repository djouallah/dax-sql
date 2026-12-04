-- By Product[ProductKey] with Product's blank row (NULL: the sales of NULL and unknown keys): lines;
-- filters on Sales[ProductKey] (ISBLANK, = 999, = 0 which a blank equals, == 0 strict) intersect the
-- row's key; Product[ProductKey] = 0 replaces it and selects only the blank row (blank = 0)
WITH f AS (
  SELECT p.ProductKey AS k, s.ProductKey AS raw
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
),
g AS (SELECT ProductKey FROM Product UNION SELECT NULL),
dim0 AS (  -- the dimension keys equal to 0 (a blank equals 0): their lines
  SELECT NULLIF(COUNT(*), 0) AS n FROM f WHERE COALESCE(k, 0) = 0
),
m AS (
  SELECT g.ProductKey,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.k IS NOT DISTINCT FROM g.ProductKey) AS lines,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.k IS NOT DISTINCT FROM g.ProductKey AND raw IS NULL) AS isblank,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.k IS NOT DISTINCT FROM g.ProductKey AND raw = 999) AS k999,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.k IS NOT DISTINCT FROM g.ProductKey AND COALESCE(raw, 0) = 0) AS eq0,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.k IS NOT DISTINCT FROM g.ProductKey AND raw = 0) AS strict0,
    (SELECT n FROM dim0) AS dim0
  FROM g
)
SELECT * FROM m
WHERE lines IS NOT NULL OR isblank IS NOT NULL OR k999 IS NOT NULL OR eq0 IS NOT NULL
   OR strict0 IS NOT NULL OR dim0 IS NOT NULL
ORDER BY ProductKey NULLS FIRST
