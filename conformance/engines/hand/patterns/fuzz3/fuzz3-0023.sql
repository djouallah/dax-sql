-- Per brand with a White or Silver product (the filter on Color, same table):
-- m0: TOTALYTD (the year of the last date) of Segment Customer Sales: sales of the customers whose
--     sales there fall in a segment (a blank sales compares as 0);
-- m1: COUNTROWS(Customer), not filtered by Product;
-- m2: US Dollar (Currency >= "US Dollar"), quarters other than 3: Sales Moving Avg 3M at the last such
--     date: the average over the 3 months' YearMonths of non-blank sales.
WITH br AS (SELECT DISTINCT Brand FROM Product WHERE Color IN ('White', 'Silver')),
s AS (SELECT p.Brand, s.CustomerKey, s."Order Date" AS od, d.YearMonth, cu.Currency, s.Quantity * s."Net Price" AS a FROM Sales s
      JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d.Date = s."Order Date"
      JOIN Currency cu ON cu.CurrencyCode = s.CurrencyCode
      WHERE p.Color IN ('White', 'Silver')),
b AS (SELECT max(Date) AS mx FROM "Date"),
ytd AS (SELECT s.Brand, s.CustomerKey, sum(a) AS a FROM s, b WHERE s.od >= make_date(year(b.mx), 1, 1) AND s.od <= b.mx GROUP BY ALL),
m0 AS (SELECT Brand, sum(a) AS v FROM ytd
       WHERE EXISTS (SELECT 1 FROM Segments g WHERE coalesce(ytd.a, 0) >= g."Min Sales" AND coalesce(ytd.a, 0) < g."Max Sales") GROUP BY ALL),
l AS (SELECT max(Date) AS d FROM "Date" WHERE Quarter <> 3),
mm AS (SELECT Brand, YearMonth, sum(a) AS a FROM s, l WHERE lower(s.Currency) >= lower('US Dollar') AND s.od > l.d - INTERVAL 3 MONTH AND s.od <= l.d GROUP BY ALL),
m2 AS (SELECT Brand, avg(a) AS v FROM mm GROUP BY ALL)
SELECT br.Brand, m0.v, (SELECT count(*) FROM Customer), m2.v
FROM br LEFT JOIN m0 ON m0.Brand = br.Brand LEFT JOIN m2 ON m2.Brand = br.Brand
