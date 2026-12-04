-- Total Cost / Total Quantity (0 -> BLANK divisor): BLANK/BLANK = BLANK, 0/BLANK = NaN, x/BLANK = inf
SELECT CustomerKey, CASE WHEN tq IS NULL OR tq = 0 THEN
    CASE WHEN tc IS NULL THEN NULL WHEN tc = 0 THEN 'NaN'::DOUBLE WHEN tc > 0 THEN 'Infinity'::DOUBLE ELSE '-Infinity'::DOUBLE END
  ELSE CAST(tc AS DOUBLE) / tq END AS r
FROM (SELECT CustomerKey, SUM(Quantity * "Unit Cost") AS tc, SUM(Quantity) AS tq FROM Sales GROUP BY CustomerKey)
