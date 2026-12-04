-- PARALLELPERIOD(-1, QUARTER) over every date: the whole quarters one quarter back, kept to the Date table.
WITH b AS (SELECT date_trunc('quarter', min(Date) - INTERVAL 3 MONTH) AS lo,
                  date_trunc('quarter', max(Date) - INTERVAL 3 MONTH) + INTERVAL 3 MONTH AS hi FROM "Date"),
dts AS (SELECT Date FROM "Date", b WHERE Date >= lo AND Date < hi)
SELECT round(sum(Quantity * "Net Price"), 2) FROM Sales WHERE "Order Date" IN (SELECT Date FROM dts)
