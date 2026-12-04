-- The best customer's sales; the average over years (the blank row's included) of all returns (no
-- context transition: the same sum each year); the smallest quantity (by ship date: no filter).
SELECT (SELECT max(t) FROM (SELECT sum(s.Amount) AS t FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY c.Customer)),
       (SELECT avg(v) FROM (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL) y, LATERAL (SELECT sum(ReturnQty) AS v FROM Returns) r),
       (SELECT min(Qty) FROM Sales)
