-- No filter: the returns of all dates' quarters shifted back one quarter; else the largest amount to 2023-10-19 (no single category).
WITH b AS (SELECT date_trunc('quarter', min("Date")) - INTERVAL 3 MONTH AS lo, date_trunc('quarter', max("Date")) AS hi FROM "Date"),
pp AS (SELECT d."Date" FROM "Date" d, b WHERE d."Date" >= b.lo AND d."Date" < b.hi)
SELECT CASE WHEN (SELECT abs(sum(ReturnQty)) FROM Returns WHERE "Date" IN (SELECT * FROM pp)) IS NULL THEN 0
            ELSE (SELECT max(Amount) FROM Sales WHERE OrderDate BETWEEN DATE '1999-01-01' AND DATE '2023-10-19') END
