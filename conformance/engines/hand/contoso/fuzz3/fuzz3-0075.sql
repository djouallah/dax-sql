-- A bare SUM is no measure: the Scale items do not apply to it; per Scale item and quarter, the quarter's sales.
WITH sc(Scale) AS (VALUES ('x2'), ('plus1')),
q AS (SELECT d.Quarter, sum(s.Amount) AS m0 FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate GROUP BY d.Quarter)
SELECT sc.Scale, q.Quarter, q.m0 FROM sc, q
