-- per Month Name and Promo (blank Promo its own group)
SELECT d."Month Name", s.Promo, SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s
JOIN "Date" AS d ON s."Order Date" = d."Date"
WHERE d."Date" IS NOT NULL
GROUP BY d."Month Name", s.Promo
