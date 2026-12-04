-- per Month Name; a sale whose order date matches no Date row falls in the blank row
SELECT d."Month Name", SUM(s.Quantity) AS v
FROM Sales AS s
LEFT JOIN "Date" AS d ON s."Order Date" = d."Date"
GROUP BY d."Month Name"
