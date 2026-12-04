-- no visible date (2030 is past the table): every time intelligence table is empty, so all blank
WITH v AS (SELECT CAST("Date" AS DATE) AS d FROM "Date" WHERE "Year" = 2030),
l AS (SELECT max(d) AS hi, min(d) AS lo FROM v),
ytd AS (SELECT CAST(dd."Date" AS DATE) AS d FROM "Date" dd, l
        WHERE CAST(dd."Date" AS DATE) BETWEEN CAST(date_trunc('year', l.hi) AS DATE) AND l.hi),
pm AS (SELECT CAST(dd."Date" AS DATE) AS d FROM "Date" dd, l
       WHERE year(dd."Date") * 12 + month(dd."Date") = year(l.lo) * 12 + month(l.lo) - 1)
SELECT (SELECT min(d) FROM v),
       (SELECT max(CAST(dd."Date" AS DATE)) FROM "Date" dd, l WHERE date_trunc('month', dd."Date") = date_trunc('month', l.hi)),
       (SELECT nullif(count(*), 0) FROM ytd), (SELECT nullif(count(*), 0) FROM pm),
       (SELECT sum(s.Amount) FROM Sales s WHERE CAST(s.OrderDate AS DATE) IN (SELECT d FROM ytd))
