-- Per quarter (Date's blank row too) and product name (Product's blank row too): within the three
-- months back from 2024-04-06 (the date filter replaces the quarter's), Return Rate * 2 plus the
-- name's product count.
WITH win AS (SELECT "Date" FROM "Date" WHERE "Date" > DATE '2024-01-06' AND "Date" <= DATE '2024-04-06'),
q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
n AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
pn AS (SELECT n.Name,
  (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product p USING (ProductKey) WHERE p.Name IS NOT DISTINCT FROM n.Name AND r."Date" IN (SELECT "Date" FROM win)) AS ret,
  (SELECT sum(s.Qty) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Name IS NOT DISTINCT FROM n.Name AND s.OrderDate IN (SELECT "Date" FROM win)) AS qty,
  (SELECT nullif(count(*), 0) FROM Product p WHERE p.Name IS NOT DISTINCT FROM n.Name) AS cnt
  FROM n),
m AS (SELECT Name, CASE WHEN ret::DOUBLE / nullif(qty, 0) IS NULL AND cnt IS NULL THEN NULL
                        ELSE coalesce(ret::DOUBLE / nullif(qty, 0) * 2, 0) + coalesce(cnt, 0) END AS m0 FROM pn)
SELECT q.Quarter, m.Name, m.m0 FROM q, m WHERE m.m0 IS NOT NULL
