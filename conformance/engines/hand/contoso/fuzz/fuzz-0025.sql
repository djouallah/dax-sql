-- Rome and Berlin in quarters 2 and 4: product count; larger of return rate and average quantity; blank.
WITH f AS (SELECT s.* FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey JOIN "Date" d ON d."Date" = s.OrderDate
           WHERE cu.City IN ('Rome', 'Berlin') AND d.Quarter IN (4, 2)),
rt AS (SELECT sum(x.ReturnQty) AS v FROM Returns x JOIN "Date" d ON d."Date" = x."Date" WHERE d.Quarter IN (4, 2))
SELECT (SELECT count(*) FROM Product),
       greatest(rt.v / nullif((SELECT sum(Qty) FROM f), 0), (SELECT avg(Qty) FROM f)),
       NULL::DOUBLE
FROM rt
