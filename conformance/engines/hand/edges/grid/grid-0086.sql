-- Total Quantity / Total Cost (blank when 0)
SELECT Quantity_ln, CASE WHEN q IS NULL THEN NULL WHEN c IS NULL OR c = 0 THEN (CASE WHEN q = 0 THEN 'NaN' ELSE 'Infinity' END)::DOUBLE * sign(q) ELSE q::DOUBLE / c::DOUBLE END
FROM (SELECT "Line Number" AS Quantity_ln, SUM(Quantity) AS q, SUM(Quantity * "Unit Cost") AS c FROM Sales GROUP BY "Line Number")
