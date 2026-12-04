-- ADDCOLUMNS(VALUES(Date[Quarter]), m0, m1): no filter on Country (a row context, not a filter), so
-- m0 takes the else branch: MAX(Target) of the quarter (CALCULATE turns the row into a filter);
-- m1: SUM(Discount) of all Sales; DATESBETWEEN from a later to an earlier date is empty: 0.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
sel AS (SELECT CASE WHEN count(*) = 1 THEN max(Country) END AS c FROM (SELECT DISTINCT Country FROM Country UNION SELECT NULL))
SELECT q.Quarter,
  CASE WHEN (SELECT c FROM sel) = 'Netherlands' THEN error('not written') ELSE
    (SELECT max(t.Target) FROM Target t JOIN "Date" d ON d."Date" = t."Date" WHERE d.Quarter IS NOT DISTINCT FROM q.Quarter) END,
  CASE WHEN (SELECT sum(Discount) FROM Sales) IS NULL THEN 0 ELSE
    (SELECT coalesce(sum(x.Quantity), 0) FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date"
     WHERE d."Date" >= DATE '2024-12-25' AND d."Date" <= DATE '2024-11-09') END
FROM q
