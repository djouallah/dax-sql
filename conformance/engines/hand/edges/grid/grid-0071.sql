-- Customers No Blank / Total Quantity (blank when 0); BLANK / x = BLANK
SELECT "Line Number", CASE WHEN c IS NULL THEN NULL WHEN q IS NULL OR q = 0 THEN (CASE WHEN c = 0 THEN 'NaN' ELSE 'Infinity' END)::DOUBLE * sign(c) ELSE c::DOUBLE / q END
FROM (SELECT "Line Number", NULLIF(COUNT(DISTINCT CustomerKey), 0) AS c, SUM(Quantity) AS q FROM Sales GROUP BY "Line Number")
