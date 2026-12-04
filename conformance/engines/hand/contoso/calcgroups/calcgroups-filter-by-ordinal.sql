-- Ordinal 2 is the PY item: SAMEPERIODLASTYEAR of 2024's dates (those that exist in Date).
WITH sel AS (SELECT Date FROM "Date" WHERE Year = 2024),
     py AS (SELECT DISTINCT CAST(s.Date - INTERVAL 1 YEAR AS DATE) AS Date FROM sel s
            WHERE CAST(s.Date - INTERVAL 1 YEAR AS DATE) IN (SELECT Date FROM "Date"))
SELECT (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM py))
