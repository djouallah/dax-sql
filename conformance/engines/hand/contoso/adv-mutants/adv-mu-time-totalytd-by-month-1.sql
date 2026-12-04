-- Each month of 2024 (with Date's blank row out of the year): sales shipped in it, and shipped from
-- January 1 through its last day (both YTD forms).
WITH k AS (SELECT Month, min("Date") AS b, max("Date") AS e FROM "Date" WHERE Year = 2024 GROUP BY Month),
g AS (SELECT k.Month,
        (SELECT sum(Amount) FROM Sales WHERE ShipDate BETWEEN k.b AND k.e AND ShipDate IN (SELECT "Date" FROM "Date")) AS ship,
        (SELECT sum(Amount) FROM Sales WHERE ShipDate BETWEEN make_date(year(k.e), 1, 1) AND k.e AND ShipDate IN (SELECT "Date" FROM "Date")) AS shipYtd
      FROM k)
SELECT Month, ship, shipYtd, shipYtd FROM g WHERE ship IS NOT NULL OR shipYtd IS NOT NULL ORDER BY Month
