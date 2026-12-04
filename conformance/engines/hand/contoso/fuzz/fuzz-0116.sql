-- Per quarter: Helmet's sales from the start of the year of the quarter's last date to it.
WITH q AS (SELECT Quarter, max("Date") AS d FROM "Date" GROUP BY Quarter),
     r AS (SELECT q.Quarter,
             (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
               WHERE p.Name = 'Helmet' AND s.OrderDate BETWEEN date_trunc('year', q.d) AND q.d) AS m0
           FROM q)
SELECT * FROM r WHERE m0 IS NOT NULL
