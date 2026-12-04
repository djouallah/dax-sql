-- Red sales in months 4 and 5; no row when blank.
SELECT m0 FROM (SELECT sum(s.Amount) AS m0 FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
                JOIN "Date" d ON d."Date" = s.OrderDate WHERE p.Color = 'Red' AND d."Month" IN (5, 4)) WHERE m0 IS NOT NULL
