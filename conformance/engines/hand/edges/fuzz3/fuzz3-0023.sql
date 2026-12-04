-- Role Retail: only Retail customers (and their sales). SUMMARIZECOLUMNS('Date'[Quarter], ...):
-- per quarter, cur = its dates (every year), py = SAMEPERIODLASTYEAR: its dates a year back within
-- the calendar.
-- m0: Sales PY. m1: the distinct quarters of py's dates (1).
-- m2: Quantity Or Zero is never blank: SELECTEDVALUE(Segment) is "Retail" (not "Online"), so
--   Avg Per Customer (the customers of the quarter's sales: Sales reaches Customer both ways) plus
--   SWITCH(Total Weight > 1: Sales Amount; Margin % < 100: Sales PY; else MIN(Target)).
WITH q AS (SELECT DISTINCT Quarter FROM "Date"),
s AS (
  SELECT d.Quarter, d.Year, x.CustomerKey, x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost,
    x.Quantity * COALESCE(p.Weight, 0) AS w
  FROM Sales x JOIN Customer c ON c.CustomerKey = x.CustomerKey
  JOIN "Date" d ON d."Date" = x."Order Date"
  LEFT JOIN Product p ON p.ProductKey = x.ProductKey
  WHERE c.Segment = 'Retail'
),
b AS (
  SELECT q.Quarter,
    (SELECT SUM(amt) FROM s WHERE s.Quarter = q.Quarter) AS amt,
    (SELECT SUM(cost) FROM s WHERE s.Quarter = q.Quarter) AS cost,
    (SELECT SUM(w) FROM s WHERE s.Quarter = q.Quarter) AS w,
    (SELECT COUNT(DISTINCT CustomerKey) FROM s WHERE s.Quarter = q.Quarter) AS ncust,
    (SELECT SUM(amt) FROM s WHERE s.Quarter = q.Quarter AND s.Year + 1 IN (SELECT Year FROM "Date" d WHERE d.Quarter = q.Quarter)) AS py,
    (SELECT NULLIF(COUNT(DISTINCT d.Quarter), 0) FROM "Date" d
      WHERE d.Quarter = q.Quarter AND d.Year + 1 IN (SELECT Year FROM "Date" e WHERE e.Quarter = q.Quarter)) AS pyq,
    (SELECT MIN(t.Target) FROM Target t JOIN "Date" d ON d."Date" = t."Date" WHERE d.Quarter = q.Quarter) AS mintgt
  FROM q
),
m0 AS (
  SELECT Quarter, py AS m0, round(pyq, 1) AS m1,
    CASE WHEN ncust > 0 THEN amt / ncust END AS avgpc,
    CASE
      WHEN COALESCE(w, 0) > 1 THEN amt
      WHEN COALESCE(CASE WHEN amt <> 0 THEN (COALESCE(amt, 0) - COALESCE(cost, 0)) / amt END, 0) < 100 THEN py
      ELSE mintgt END AS sw
  FROM b
),
m AS (
  SELECT Quarter, m0, m1,
    CASE WHEN avgpc IS NULL AND sw IS NULL THEN NULL ELSE COALESCE(avgpc, 0) + COALESCE(sw, 0) END AS m2
  FROM m0
)
SELECT * FROM m WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
