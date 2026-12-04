-- Each year (Date's blank row too): the year's sales to its last day, the city targets (Date does not filter them).
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL)
SELECT y.Year,
       (SELECT sum(s.Amount) FROM Sales s WHERE year(s.OrderDate) = y.Year
          AND s.OrderDate <= (SELECT max("Date") FROM "Date" d WHERE d.Year = y.Year)),
       (SELECT sum(Target) FROM CityTarget)
FROM y
