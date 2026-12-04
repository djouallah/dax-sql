-- Feb 2024: the month's (quarter's) last day, the filter argument kept along with it.
WITH v AS (SELECT CAST("Date" AS DATE) AS d FROM "Date" WHERE Year = 2024 AND Month = 2),
l AS (SELECT max(d) AS hi FROM v),
eom AS (SELECT max(CAST(dd."Date" AS DATE)) AS d FROM "Date" dd, l WHERE date_trunc('month', dd."Date") = date_trunc('month', l.hi)),
eoq AS (SELECT max(CAST(dd."Date" AS DATE)) AS d FROM "Date" dd, l WHERE date_trunc('quarter', dd."Date") = date_trunc('quarter', l.hi)),
sd AS (SELECT s.Amount, CAST(s.OrderDate AS DATE) AS od, d.Year, d.Quarter, p.Color
       FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate LEFT JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT (SELECT sum(Amount) FROM sd WHERE od = (SELECT d FROM eom) AND Year = 2023),
       (SELECT sum(Amount) FROM sd WHERE od = (SELECT d FROM eom) AND Year = 2024),
       (SELECT sum(Amount) FROM sd WHERE od = (SELECT d FROM eoq) AND Quarter = 1),
       (SELECT sum(Amount) FROM sd WHERE od = (SELECT d FROM eom) AND Color = 'Red')
