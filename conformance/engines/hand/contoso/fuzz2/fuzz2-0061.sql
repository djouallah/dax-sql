-- Per month (with the blank row): its rounded sales less the dense rank of its best customer's
-- sales among the cities' best (blank as 0); the lowest.
WITH m AS (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL),
c AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
cs AS (SELECT d."Month", cu.City, cu.Customer, sum(s.Amount) AS a FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
       JOIN Customer cu ON cu.CustomerKey = s.CustomerKey GROUP BY d."Month", cu.City, cu.Customer),
r AS (SELECT m."Month",
        (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Month" = m."Month") AS tot,
        coalesce((SELECT max(a) FROM cs WHERE cs."Month" = m."Month"), 0) AS cur
      FROM m),
k AS (SELECT r."Month",
        coalesce(round(r.tot, 2), 0) -
        (1 + (SELECT count(DISTINCT v) FROM (SELECT coalesce((SELECT max(a) FROM cs WHERE cs."Month" = r."Month" AND cs.City = c.City), 0) AS v FROM c) x
              WHERE x.v > r.cur)) AS m0
      FROM r)
SELECT "Month", m0 FROM k QUALIFY rank() OVER (ORDER BY m0 ASC) <= 1
