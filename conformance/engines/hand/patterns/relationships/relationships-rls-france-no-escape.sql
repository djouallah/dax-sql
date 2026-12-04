-- Role France: ALL and REMOVEFILTERS see only French customers and their sales.
WITH dc AS (SELECT d.Date AS dt, c.CurrencyCode AS cc FROM "Date" d CROSS JOIN Currency c),
ld AS (SELECT dc.dt, dc.cc, e.Date AS ld FROM dc ASOF JOIN ExchangeRate e ON e.CurrencyCode = dc.cc AND dc.dt >= e.Date),
rate AS (SELECT ld.dt, ld.cc, avg(e.Rate) AS r FROM ld JOIN ExchangeRate e ON e.CurrencyCode = ld.cc AND e.Date = ld.ld GROUP BY ALL),
cu AS (SELECT * FROM Customer WHERE Country = 'France'),
s AS (SELECT s.*, s.Quantity * s."Net Price" AS a FROM Sales s JOIN cu USING (CustomerKey)),
g AS (SELECT "Order Date" AS dt, CurrencyCode AS cc, sum(a) AS a FROM s GROUP BY ALL)
SELECT (SELECT sum(a) FROM s), (SELECT sum(a) FROM s), (SELECT count(*) FROM s), (SELECT count(*) FROM cu),
  (SELECT count(DISTINCT Country) FROM cu),
  (SELECT sum(g.a * rate.r) FROM g LEFT JOIN rate ON rate.dt = g.dt AND rate.cc = g.cc)
