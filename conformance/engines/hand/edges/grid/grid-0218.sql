-- total cost of sales whose order date is a non-blank Date row
SELECT SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s
JOIN "Date" AS d ON s."Order Date" = d."Date"
WHERE d."Date" IS NOT NULL
