WITH v1 AS (SELECT f.*, o.Quarter FROM Sales f JOIN "Date" o ON f.ShipDate = o."Date")
SELECT q.Quarter, q.ShipDate, (SELECT sum(s.Amount) FROM Sales s
  WHERE (s.OrderDate, s.ShipDate, s.ProductKey, s.CustomerKey, s.Qty, s.Amount) IN (
    SELECT (v.OrderDate, v.ShipDate, v.ProductKey, v.CustomerKey, v.Qty, v.Amount) FROM v1 v
    WHERE v.Quarter = q.Quarter AND v.ShipDate = q.ShipDate)) AS v
FROM (SELECT DISTINCT Quarter, ShipDate FROM v1) q
