-- Feb 2024: sales on the month's last day, and on the day before it began.
WITH v AS (SELECT CAST("Date" AS DATE) AS d FROM "Date" WHERE Year = 2024 AND Month = 2),
l AS (SELECT max(d) AS hi, min(d) AS lo FROM v),
eom AS (SELECT max(CAST(dd."Date" AS DATE)) AS d FROM "Date" dd, l WHERE date_trunc('month', dd."Date") = date_trunc('month', l.hi)),
bom AS (SELECT max(CAST(dd."Date" AS DATE)) AS d FROM "Date" dd, l WHERE CAST(dd."Date" AS DATE) = CAST(date_trunc('month', l.lo) AS DATE) - 1)
SELECT (SELECT sum(Amount) FROM Sales WHERE CAST(OrderDate AS DATE) = (SELECT d FROM eom)),
       (SELECT sum(Amount) FROM Sales WHERE CAST(OrderDate AS DATE) = (SELECT d FROM bom))
