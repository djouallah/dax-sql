-- February by year: sales, the days a year back (in the table) and their sales, the days.
WITH k AS (SELECT Year, Month FROM "Date" WHERE Month = 2 GROUP BY Year, Month),
sh AS (SELECT DISTINCT k.Year, k.Month, (d."Date" - INTERVAL 1 YEAR)::DATE AS py FROM k JOIN "Date" d ON d.Year = k.Year AND d.Month = k.Month),
pyd AS (SELECT sh.Year, sh.Month, d."Date" FROM sh JOIN "Date" d ON d."Date" = sh.py),
g AS (SELECT k.Year, k.Month,
        (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Year = k.Year AND d.Month = k.Month) AS s,
        (SELECT sum(s.Amount) FROM Sales s WHERE s.OrderDate IN (SELECT "Date" FROM pyd WHERE pyd.Year = k.Year AND pyd.Month = k.Month)) AS py,
        (SELECT nullif(count(DISTINCT "Date"), 0) FROM pyd WHERE pyd.Year = k.Year AND pyd.Month = k.Month) AS pyDays,
        (SELECT nullif(count(*), 0) FROM "Date" d WHERE d.Year = k.Year AND d.Month = k.Month) AS days
      FROM k)
SELECT * FROM g WHERE s IS NOT NULL OR py IS NOT NULL OR pyDays IS NOT NULL OR days IS NOT NULL ORDER BY Year, Month
