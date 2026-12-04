-- Date does not filter CityTarget (it reaches only Sales): the target is the whole total on every Year,
-- the Date table's blank row included.
SELECT y.Year, (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year IS NOT DISTINCT FROM y.Year),
       (SELECT sum(Target) FROM CityTarget)
FROM (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL) y
ORDER BY y.Year NULLS FIRST;
SELECT (SELECT sum(Amount) FROM Sales), (SELECT sum(Target) FROM CityTarget)
