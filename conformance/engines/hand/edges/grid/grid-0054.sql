-- Total Cost / Total Cost (0 -> BLANK divisor): BLANK/BLANK = BLANK, 0/BLANK = NaN
SELECT StoreKey, CASE WHEN tc IS NULL THEN NULL WHEN tc = 0 THEN 'NaN'::DOUBLE ELSE CAST(tc AS DOUBLE) / tc END AS r
FROM (SELECT StoreKey, SUM(Quantity * "Unit Cost") AS tc FROM Sales GROUP BY StoreKey)
