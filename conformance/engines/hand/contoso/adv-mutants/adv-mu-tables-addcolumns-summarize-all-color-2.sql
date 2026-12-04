-- Year x month of the order dates: the sales ordered and the sales shipped in it.
WITH k AS (SELECT DISTINCT d.Year, d.Month FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate)
SELECT k.Year, k.Month,
  (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Year = k.Year AND d.Month = k.Month),
  (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.ShipDate WHERE d.Year = k.Year AND d.Month = k.Month)
FROM k ORDER BY k.Year, k.Month
