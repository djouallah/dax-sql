-- per Quantity among Sales rows with an Order Date; v = [Total Cost] = SUMX(Quantity * Unit Cost)
SELECT s.Quantity, SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s
WHERE s."Order Date" IS NOT NULL
GROUP BY s.Quantity
