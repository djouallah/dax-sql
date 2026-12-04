-- m0 the average quantity rounded; m1 SUM(quantity) (no context transition) once per quarter Target holds
SELECT round(abs(avg(Quantity)), 2) AS m0,
       (SELECT COUNT(DISTINCT d.Quarter) + MAX(CASE WHEN d."Date" IS NULL THEN 1 ELSE 0 END)
        FROM Target t LEFT JOIN "Date" d ON d."Date" = t."Date") * SUM(Quantity) AS m1
FROM Sales
