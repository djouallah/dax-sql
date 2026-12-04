-- weekend x quarter (each with Date's blank row): the sales amount (customers never top 1000) over the
-- total cost of 2023-04-09..2023-07-08 (DATESINPERIOD, the whole Date table's filter replaced), over
-- LEN(LEFT(UPPER(the brands, with the blank, joined by '|' ascending), 4))
WITH wk AS (SELECT DISTINCT Weekend FROM "Date" UNION SELECT NULL),
qs AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
s AS (
  SELECT d.Weekend, d.Quarter, s."Order Date" AS od, s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s LEFT JOIN "Date" d ON d."Date" = s."Order Date"
),
den AS (
  SELECT SUM(cost) AS c FROM s
  WHERE od IN (SELECT "Date" FROM "Date" WHERE "Date" > DATE '2023-07-08' - INTERVAL 3 MONTH AND "Date" <= DATE '2023-07-08')
),
brands AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
txt AS (SELECT length(left(upper(string_agg(COALESCE(Brand, ''), '|' ORDER BY Brand NULLS FIRST)), 4)) AS l FROM brands)
SELECT w.Weekend, q.Quarter,
  ((SELECT SUM(amt) FROM s WHERE s.Weekend IS NOT DISTINCT FROM w.Weekend AND s.Quarter IS NOT DISTINCT FROM q.Quarter)
    / NULLIF((SELECT c FROM den), 0)) / NULLIF((SELECT abs(l) FROM txt), 0) AS m0
FROM wk w, qs q
