-- An empty date range: no returns; the larger of the names' distinct count
-- and the line value; the larger of the sales by ship date and the orders.
SELECT CAST(NULL AS BIGINT) AS m0,
  greatest((SELECT count(DISTINCT Name) FROM Product),
           (SELECT sum(s.Qty * p.Price) FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey)) AS m1,
  greatest((SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.ShipDate), (SELECT count(*) FROM Sales)) AS m2
