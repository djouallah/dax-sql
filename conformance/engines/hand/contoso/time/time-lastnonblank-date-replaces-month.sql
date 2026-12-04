-- The last date up to 2024-03-10 (any month: each date replaces the month filter) with a sale.
SELECT max(CAST(d."Date" AS DATE)) FROM "Date" d
WHERE CAST(d."Date" AS DATE) <= DATE '2024-03-10' AND EXISTS (SELECT 1 FROM Sales s WHERE s.OrderDate = d."Date")
