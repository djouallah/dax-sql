-- Each month of 2024: the sales of the three months ending on its last day (a filter on the date key
-- removes the year and month filters).
WITH k AS (SELECT Year, Month, max("Date") AS e FROM "Date" WHERE Year = 2024 GROUP BY Year, Month),
g AS (SELECT k.Year, k.Month,
        (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT "Date" FROM "Date"
            WHERE "Date" <= k.e AND "Date" > CASE WHEN k.e = last_day(k.e) THEN last_day(k.e - INTERVAL 3 MONTH) ELSE k.e - INTERVAL 3 MONTH END)) AS r3
      FROM k)
SELECT * FROM g WHERE r3 IS NOT NULL ORDER BY Year, Month
