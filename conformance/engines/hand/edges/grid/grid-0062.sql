-- NOT (Discount = 0): a blank discount equals 0; DISTINCTCOUNTNOBLANK: blank when no key
SELECT "Line Number", NULLIF(COUNT(DISTINCT CustomerKey), 0) AS v FROM Sales
WHERE NOT (COALESCE(Discount, 0) = 0) OR "Unit Price" IN (18.75, 12.5)
GROUP BY "Line Number"
