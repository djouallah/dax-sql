-- rows whose Promo <> TRUE (a blank Promo is FALSE); v = SUM(Quantity)
SELECT s.Quantity, SUM(s.Quantity) AS v
FROM Sales AS s
WHERE NOT COALESCE(s.Promo, FALSE)
GROUP BY s.Quantity
