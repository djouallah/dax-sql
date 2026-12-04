-- Quantity per quarter, the lowest four.
WITH r AS (SELECT d.Quarter, sum(s.Qty) AS m0 FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate GROUP BY d.Quarter)
SELECT Quarter, m0 FROM r QUALIFY rank() OVER (ORDER BY m0 ASC) <= 4
