-- DATESINPERIOD ends on 2023-11-17; TOTALYTD runs from that year's January 1 to its last date
WITH p AS (
  SELECT max("Date") AS last FROM "Date"
  WHERE "Date" > DATE '2023-11-17' - INTERVAL 1 MONTH AND "Date" <= DATE '2023-11-17'
)
SELECT sum(s.Quantity) FROM Sales s, p
WHERE s."Order Date" BETWEEN make_date(year(p.last), 1, 1) AND p.last
