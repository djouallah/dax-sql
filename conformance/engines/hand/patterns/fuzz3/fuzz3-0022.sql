-- Role France. Per quarter (and Date's blank row):
-- m0: French sales ordered in the quarter and delivered on a date of the quarter (any year);
-- m1: the quarters of SAMEPERIODLASTYEAR of the quarter's dates;
-- m2: the Metric table (three rows, no relationship) never has one value selected, so Category
--     Rank By Metric is blank and m2 is the IF's 0.
WITH s AS (SELECT od.Quarter AS oq, dd.Quarter AS dq, s.Quantity * s."Net Price" AS a FROM Sales s
           JOIN Customer c ON c.CustomerKey = s.CustomerKey
           JOIN "Date" od ON od.Date = s."Order Date" JOIN "Date" dd ON dd.Date = s."Delivery Date"
           WHERE c.Country = 'France'),
q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL)
SELECT q.Quarter,
  (SELECT sum(a) FROM s WHERE s.oq = q.Quarter AND s.dq = q.Quarter),
  (SELECT NULLIF(count(DISTINCT p.Quarter), 0) FROM "Date" d JOIN "Date" p ON p.Date = d.Date - INTERVAL 1 YEAR WHERE d.Quarter = q.Quarter),
  0
FROM q
