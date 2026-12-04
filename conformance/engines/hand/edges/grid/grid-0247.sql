-- day name by target brand
SELECT d."Day Name", t.Brand, SUM(t.Target) AS v
FROM Target AS t
LEFT JOIN "Date" AS d ON t."Date" = d."Date"
GROUP BY d."Day Name", t.Brand
