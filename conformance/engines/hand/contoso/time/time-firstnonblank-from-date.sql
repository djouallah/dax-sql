-- The first date from 2024-03-01 with a sale.
SELECT min(CAST(d."Date" AS DATE)) FROM "Date" d
WHERE CAST(d."Date" AS DATE) >= DATE '2024-03-01' AND EXISTS (SELECT 1 FROM Sales s WHERE s.OrderDate = d."Date")
