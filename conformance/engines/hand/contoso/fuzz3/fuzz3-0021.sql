-- Role Paris: Paris customers' sales only. Year and quarter: the April inside the year to the
-- quarter's end, shifted back a year.
WITH g AS (SELECT DISTINCT Year, Quarter FROM "Date" UNION ALL SELECT NULL, NULL),
f AS (SELECT s.* FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.City = 'Paris'),
r AS (SELECT g.Year, g.Quarter,
             (SELECT sum(f.Amount) FROM f WHERE (f.OrderDate + INTERVAL 1 YEAR) IN
                (SELECT d."Date" FROM "Date" d WHERE d.Month = 4 AND d."Date" BETWEEN date_trunc('year', l.last) AND l.last)) AS m0
      FROM g, LATERAL (SELECT max("Date") AS last FROM "Date" d WHERE d.Year = g.Year AND d.Quarter = g.Quarter) l)
SELECT * FROM r WHERE m0 IS NOT NULL
