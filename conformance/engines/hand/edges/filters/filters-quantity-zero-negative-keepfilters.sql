-- By Sales[Quantity]: lines, sales, the share of all lines; Quantity > 0 replacing the row's
-- quantity (every positive line) against KEEPFILTERS intersecting it; KEEPFILTERS of <> 0 and of
-- = BLANK() (a zero equals the blank); lines of negative quantities over all lines
WITH g AS (SELECT DISTINCT Quantity AS q FROM Sales),
tot AS (
  SELECT COUNT(*) AS lines, NULLIF(COUNT(*) FILTER (WHERE Quantity > 0), 0) AS pos,
    NULLIF(COUNT(*) FILTER (WHERE Quantity < 0), 0) AS neg
  FROM Sales
),
m AS (
  SELECT g.q,
    (SELECT NULLIF(COUNT(*), 0) FROM Sales AS s WHERE s.Quantity IS NOT DISTINCT FROM g.q) AS lines,
    (SELECT SUM(s.Quantity * s."Unit Price") FROM Sales AS s WHERE s.Quantity IS NOT DISTINCT FROM g.q) AS sales
  FROM g
)
SELECT m.q, m.lines, m.sales,
  CASE WHEN tot.lines <> 0 THEN m.lines / tot.lines END,
  tot.pos,
  CASE WHEN COALESCE(m.q, 0) > 0 THEN m.lines END,
  CASE WHEN COALESCE(m.q, 0) <> 0 THEN m.lines END,
  CASE WHEN COALESCE(m.q, 0) = 0 THEN m.lines END,
  tot.neg
FROM m, tot
ORDER BY m.q NULLS FIRST
