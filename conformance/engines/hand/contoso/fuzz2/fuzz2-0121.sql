-- The line value; the largest line value of a quarter.
WITH sf AS (SELECT s.Qty * p.Price AS lv, d.Quarter FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate)
SELECT (SELECT sum(lv) FROM sf), (SELECT max(v) FROM (SELECT sum(lv) AS v FROM sf GROUP BY Quarter))
