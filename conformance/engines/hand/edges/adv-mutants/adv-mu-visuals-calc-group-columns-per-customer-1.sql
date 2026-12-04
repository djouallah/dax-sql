-- under the Retail role (Customer: Segment = Retail; Sales: those customers' lines, the lines of a
-- key no customer has hidden): the Adjust calculation group on columns, Segment (and a grand
-- total) on rows; no date filter, so Current and Shipped = every sale, PY = the sales of 2023
-- (the Date table shifted back a year), YTD = the sales of 2024 (the year of the last date); Per
-- Customer divides Sales Amount by the role's distinct customers with sales, Lines left alone. A
-- cell with both measures blank is not there.
WITH items AS (
  SELECT * FROM (VALUES (0, 'Current'), (1, 'PY'), (2, 'YTD'), (3, 'Shipped'), (4, 'Per Customer')) AS t(Ordinal, Adjust)
), f AS (
  SELECT c.Segment, s.CustomerKey, s.Quantity * s."Unit Price" AS amt, year(s."Order Date") AS y
  FROM Sales AS s JOIN Customer AS c ON c.CustomerKey = s.CustomerKey
  WHERE c.Segment = 'Retail'
), rows_ AS (
  SELECT Segment, false AS tot FROM f GROUP BY Segment
  UNION ALL SELECT NULL, true
), base AS (
  SELECT r.Segment, r.tot,
    SUM(f.amt) AS amt, COUNT(f.y) AS lines,
    SUM(f.amt) FILTER (WHERE f.y = 2023) AS amt23, COUNT(f.y) FILTER (WHERE f.y = 2023) AS lines23,
    SUM(f.amt) FILTER (WHERE f.y = 2024) AS amt24, COUNT(f.y) FILTER (WHERE f.y = 2024) AS lines24,
    COUNT(DISTINCT f.CustomerKey) AS custs
  FROM rows_ AS r JOIN f ON r.tot OR f.Segment IS NOT DISTINCT FROM r.Segment
  GROUP BY r.Segment, r.tot
), cells AS (
  SELECT b.Segment, b.tot, i.Ordinal, i.Adjust,
    CASE i.Ordinal WHEN 0 THEN b.amt WHEN 1 THEN b.amt23 WHEN 2 THEN b.amt24 WHEN 3 THEN b.amt
      ELSE CASE WHEN b.custs = 0 THEN NULL ELSE b.amt / b.custs END END AS amount,
    nullif(CASE i.Ordinal WHEN 1 THEN b.lines23 WHEN 2 THEN b.lines24 ELSE b.lines END, 0) AS lines
  FROM base AS b CROSS JOIN items AS i
), core AS (
  SELECT * FROM cells WHERE amount IS NOT NULL OR lines IS NOT NULL
)
SELECT Ordinal, Adjust FROM core GROUP BY Ordinal, Adjust ORDER BY Ordinal, Adjust;
WITH items AS (
  SELECT * FROM (VALUES (0, 'Current'), (1, 'PY'), (2, 'YTD'), (3, 'Shipped'), (4, 'Per Customer')) AS t(Ordinal, Adjust)
), f AS (
  SELECT c.Segment, s.CustomerKey, s.Quantity * s."Unit Price" AS amt, year(s."Order Date") AS y
  FROM Sales AS s JOIN Customer AS c ON c.CustomerKey = s.CustomerKey
  WHERE c.Segment = 'Retail'
), rows_ AS (
  SELECT Segment, false AS tot FROM f GROUP BY Segment
  UNION ALL SELECT NULL, true
), base AS (
  SELECT r.Segment, r.tot,
    SUM(f.amt) AS amt, COUNT(f.y) AS lines,
    SUM(f.amt) FILTER (WHERE f.y = 2023) AS amt23, COUNT(f.y) FILTER (WHERE f.y = 2023) AS lines23,
    SUM(f.amt) FILTER (WHERE f.y = 2024) AS amt24, COUNT(f.y) FILTER (WHERE f.y = 2024) AS lines24,
    COUNT(DISTINCT f.CustomerKey) AS custs
  FROM rows_ AS r JOIN f ON r.tot OR f.Segment IS NOT DISTINCT FROM r.Segment
  GROUP BY r.Segment, r.tot
), cells AS (
  SELECT b.Segment, b.tot, i.Ordinal, i.Adjust,
    CASE i.Ordinal WHEN 0 THEN b.amt WHEN 1 THEN b.amt23 WHEN 2 THEN b.amt24 WHEN 3 THEN b.amt
      ELSE CASE WHEN b.custs = 0 THEN NULL ELSE b.amt / b.custs END END AS amount,
    nullif(CASE i.Ordinal WHEN 1 THEN b.lines23 WHEN 2 THEN b.lines24 ELSE b.lines END, 0) AS lines
  FROM base AS b CROSS JOIN items AS i
), core AS (
  SELECT * FROM cells WHERE amount IS NOT NULL OR lines IS NOT NULL
), sec AS (
  SELECT Ordinal, Adjust, row_number() OVER (ORDER BY Ordinal, Adjust) - 1 AS ix
  FROM (SELECT DISTINCT Ordinal, Adjust FROM core)
)
SELECT c.Segment, c.tot, c.amount, c.lines, sec.ix
FROM core AS c JOIN sec USING (Ordinal, Adjust)
ORDER BY c.tot DESC, c.Segment IS NOT NULL, lower(c.Segment), sec.ix
