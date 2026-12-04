-- Per gender (and Customer's blank row): sales over the whole quarters one quarter back of every date.
WITH b AS (SELECT date_trunc('quarter', min(Date) - INTERVAL 3 MONTH) AS lo,
                  date_trunc('quarter', max(Date) - INTERVAL 3 MONTH) + INTERVAL 3 MONTH AS hi FROM "Date"),
dts AS (SELECT Date FROM "Date", b WHERE Date >= lo AND Date < hi),
g AS (SELECT DISTINCT Gender FROM Customer UNION ALL SELECT NULL)
SELECT g.Gender, (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
                  WHERE c.Gender = g.Gender AND s."Order Date" IN (SELECT Date FROM dts))
FROM g
