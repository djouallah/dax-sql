-- The five first sales by order date (then product, customer): their order and ship dates; the
-- days from one to the other, both included, that are not Saturday or Sunday, and that are not
-- Friday or Saturday (weekend 7); YEARFRAC 30/360 US (basis 0) and actual/actual (basis 1).
WITH s AS (SELECT OrderDate::DATE AS a, ShipDate::DATE AS b FROM Sales
           ORDER BY OrderDate, ProductKey, CustomerKey LIMIT 5),
n AS (SELECT a, b,
             (SELECT count(*) FROM range(a, b + 1, INTERVAL 1 DAY) r(x) WHERE isodow(x) NOT IN (6, 7)) AS wd,
             (SELECT count(*) FROM range(a, b + 1, INTERVAL 1 DAY) r(x) WHERE isodow(x) NOT IN (5, 6)) AS fs,
             month(a) = 2 AND last_day(a) = a AS a_feb, month(b) = 2 AND last_day(b) = b AS b_feb
      FROM s),
y AS (SELECT *,
             CASE WHEN a_feb OR day(a) = 31 THEN 30 ELSE day(a) END AS d1,
             CASE WHEN a_feb AND b_feb THEN 30 WHEN day(b) = 31 AND (day(a) >= 30 OR a_feb) THEN 30 ELSE day(b) END AS d2,
             CASE WHEN year(a) = year(b) THEN datediff('day', make_date(year(a), 1, 1), make_date(year(a) + 1, 1, 1))
                  WHEN b <= a + INTERVAL 1 YEAR THEN
                    CASE WHEN (datediff('day', make_date(year(a), 1, 1), make_date(year(a) + 1, 1, 1)) = 366 AND a <= make_date(year(a), 2, 29))
                           OR (datediff('day', make_date(year(b), 1, 1), make_date(year(b) + 1, 1, 1)) = 366 AND b >= make_date(year(b), 2, 29))
                         THEN 366 ELSE 365 END
                  ELSE datediff('day', make_date(year(a), 1, 1), make_date(year(b) + 1, 1, 1)) / (year(b) - year(a) + 1.0) END AS ylen
      FROM n)
SELECT a::TIMESTAMP, b::TIMESTAMP, wd, fs,
       ((year(b) - year(a)) * 360 + (month(b) - month(a)) * 30 + (d2 - d1)) / 360.0,
       datediff('day', a, b) / ylen
FROM y ORDER BY a, b
