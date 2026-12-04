-- SUMMARIZECOLUMNS('Date'[Quarter], AVERAGE(Unit Price) over DATESBETWEEN(2024-06-23, 2023-11-22)
-- (start after end: no date), MAX('Target'[Target]))
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
m AS (
  SELECT q.Quarter,
    (SELECT AVG(x."Unit Price") FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date"
      WHERE d."Date" BETWEEN DATE '2024-06-23' AND DATE '2023-11-22') AS m0,
    (SELECT MAX(t.Target) FROM Target t LEFT JOIN "Date" d ON d."Date" = t."Date" WHERE d.Quarter IS NOT DISTINCT FROM q.Quarter) AS m1
  FROM q
)
SELECT * FROM m WHERE m0 IS NOT NULL OR m1 IS NOT NULL
