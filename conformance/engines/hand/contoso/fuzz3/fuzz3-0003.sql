-- The 12 months to 2024-05-02 replace the month's filter (a filter on the date column of the date
-- table): every month (the blank one too) gets the same value; TOPN keeps the ties.
WITH p AS (SELECT "Date" FROM "Date" WHERE "Date" > DATE '2024-05-02' - INTERVAL 12 MONTH AND "Date" <= DATE '2024-05-02'),
v AS (SELECT CASE WHEN (SELECT max(ReturnQty) FROM Returns WHERE "Date" IN (SELECT * FROM p)) > 100
                  THEN (SELECT count(*) FROM Sales WHERE OrderDate IN (SELECT * FROM p))
                  ELSE (SELECT sum(ReturnQty) FROM Returns WHERE "Date" IN (SELECT * FROM p))
                       / (SELECT sum(Qty) FROM Sales WHERE OrderDate IN (SELECT * FROM p)) END AS m0),
m AS (SELECT DISTINCT Month FROM "Date" UNION ALL SELECT NULL),
r AS (SELECT m.Month, v.m0 FROM m, v)
SELECT * FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 ASC) <= 2
