-- Per product: returned quantity over sold quantity; blank (dropped) with no returns or no sales.
WITH r AS (SELECT ProductKey, sum(ReturnQty) AS r FROM Returns GROUP BY ProductKey),
     q AS (SELECT ProductKey, sum(Qty) AS q FROM Sales GROUP BY ProductKey)
SELECT p.Name, sum(r.r) / sum(q.q)
FROM Product p JOIN r ON r.ProductKey = p.ProductKey JOIN q ON q.ProductKey = p.ProductKey
GROUP BY p.Name
HAVING sum(q.q) <> 0
