-- No grouping; colors other than Black (blank row kept), city Rome. SUM(Qty) has no context
-- transition: every customer of ALL(Customer[Customer]) gets the same value, rank 1 (dense).
-- m1: the largest return of the kept colors' products (City does not reach Returns).
WITH colors AS (SELECT Color FROM (SELECT DISTINCT Color FROM Product UNION SELECT NULL) WHERE coalesce(Color, '') <> 'Black'),
     ctx AS (SELECT sum(s.Qty) AS q FROM Sales s JOIN Product p USING (ProductKey) JOIN Customer c USING (CustomerKey)
             WHERE p.Color IN (SELECT Color FROM colors) AND c.City IN ('zz-none', 'Rome')),
     custs AS (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL),
     ranked AS (SELECT (SELECT q FROM ctx) AS v FROM custs),
     m0 AS (SELECT 1 + count(DISTINCT r.v) FILTER (WHERE coalesce(r.v, 0) > coalesce((SELECT q FROM ctx), 0)) AS m0 FROM ranked r),
     m1 AS (SELECT CASE WHEN EXISTS (SELECT 1 FROM Category) THEN max(r.ReturnQty) END AS m1
            FROM Returns r JOIN Product p USING (ProductKey) WHERE p.Color IN (SELECT Color FROM colors))
SELECT m0, m1 FROM m0, m1
