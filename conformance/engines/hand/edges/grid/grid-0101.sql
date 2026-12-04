-- per Quantity: TQ = SUM(Quantity); a = TQ * 2 (blank stays blank), b = TQ + 1 (blank is 0), c = COALESCE(TQ, 0)
SELECT s.Quantity, SUM(s.Quantity) * 2 AS a, COALESCE(SUM(s.Quantity), 0) + 1 AS b, COALESCE(SUM(s.Quantity), 0) AS c
FROM Sales AS s
GROUP BY s.Quantity
