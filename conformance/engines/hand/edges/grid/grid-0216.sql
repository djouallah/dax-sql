-- per Month Name, sales other than order 195 (a blank order number compares as 0, kept)
SELECT d."Month Name", SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s
JOIN "Date" AS d ON s."Order Date" = d."Date"
WHERE COALESCE(s."Order Number", 0) <> 195 AND d."Date" IS NOT NULL
GROUP BY d."Month Name"
