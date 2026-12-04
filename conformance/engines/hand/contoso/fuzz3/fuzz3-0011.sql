-- Red products priced 20, 50 or 60, sold in 2023.
SELECT m0 FROM (SELECT sum(s.Amount) AS m0 FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
                JOIN "Date" d ON d."Date" = s.OrderDate
                WHERE d.Year = 2023 AND p.Price IN (20, 50, 60) AND p.Color = 'Red') WHERE m0 IS NOT NULL
