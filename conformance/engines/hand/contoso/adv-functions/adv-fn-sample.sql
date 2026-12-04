WITH r AS (
  SELECT *, row_number() OVER (ORDER BY OrderDate) - 1 AS i, count(*) OVER () AS n FROM Sales
)
SELECT OrderDate, ShipDate, ProductKey, CustomerKey, Qty, Amount FROM r
WHERE i IN (SELECT round(k * (n - 1) / 2.0) FROM range(3) t(k))
ORDER BY OrderDate
