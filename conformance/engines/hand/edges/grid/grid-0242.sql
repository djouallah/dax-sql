-- month by target brand, targets on a Date row
SELECT d."Month", t.Brand, SUM(t.Target) AS v
FROM Target AS t
JOIN "Date" AS d ON t."Date" = d."Date"
GROUP BY d."Month", t.Brand
