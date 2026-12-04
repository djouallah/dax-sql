-- By year: sales, and sales on the year's days a year back (in the table).
WITH k AS (SELECT DISTINCT Year FROM "Date"),
g AS (SELECT k.Year,
        (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Year = k.Year) AS s,
        (SELECT sum(s.Amount) FROM Sales s WHERE CAST(s.OrderDate AS DATE) IN (
            SELECT CAST(dd."Date" AS DATE) FROM "Date" dd WHERE CAST(dd."Date" AS DATE) IN (
              SELECT CAST(d."Date" - INTERVAL 1 YEAR AS DATE) FROM "Date" d WHERE d.Year = k.Year))) AS py
      FROM k
      UNION ALL
      SELECT NULL, (SELECT sum(Amount) FROM Sales WHERE OrderDate IS NULL OR OrderDate NOT IN (SELECT "Date" FROM "Date")), NULL)
SELECT * FROM g WHERE s IS NOT NULL OR py IS NOT NULL
