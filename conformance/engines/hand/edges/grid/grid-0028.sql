-- DAX: a blank compares as 0 / FALSE
SELECT CustomerKey, SUM(Quantity) AS v FROM Sales
WHERE COALESCE("Unit Price", 0) < 35.99 OR COALESCE(Promo, FALSE) = FALSE
GROUP BY CustomerKey
