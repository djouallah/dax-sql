-- By Product[Brand] (with Product's blank row): lines; with Customer[Segment] = "" (matching "", a
-- stored NULL and Customer's blank row: the lines of unknown and NULL customer keys), == "" (only
-- ""), ISBLANK (NULL and the blank row), = "" with CROSSFILTER NONE (no filter reaches Sales: the
-- brand's lines); Customer rows the brand reaches both ways, and all of them one way
WITH f AS (
  SELECT p.Brand, c.CustomerKey AS ck, c.Segment, c.CustomerKey IS NULL AS blank_row
  FROM Sales AS s
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  LEFT JOIN Customer AS c ON c.CustomerKey = s.CustomerKey
),
g AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
m AS (
  SELECT g.Brand,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.Brand IS NOT DISTINCT FROM g.Brand) AS lines,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.Brand IS NOT DISTINCT FROM g.Brand AND COALESCE(Segment, '') = '') AS eq,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.Brand IS NOT DISTINCT FROM g.Brand AND Segment = '') AS strict,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.Brand IS NOT DISTINCT FROM g.Brand AND Segment IS NULL) AS isblank,
    (SELECT NULLIF(COUNT(DISTINCT ck), 0) FROM f WHERE f.Brand IS NOT DISTINCT FROM g.Brand) AS cust_rows,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer) AS one_way
  FROM g
)
SELECT Brand, lines, eq, strict, isblank, lines, cust_rows, one_way FROM m
WHERE lines IS NOT NULL OR eq IS NOT NULL OR strict IS NOT NULL OR isblank IS NOT NULL
   OR cust_rows IS NOT NULL OR one_way IS NOT NULL
ORDER BY Brand IS NOT NULL, Brand COLLATE en_us
