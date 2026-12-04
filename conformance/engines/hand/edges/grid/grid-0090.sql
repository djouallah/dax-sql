-- per (Quantity, Promo) present in Sales; v = [Lines] = COUNTROWS(Sales)
SELECT s.Quantity, s.Promo, COUNT(*) AS v
FROM Sales AS s
GROUP BY s.Quantity, s.Promo
