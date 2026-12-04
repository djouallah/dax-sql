SELECT p.Name, count(DISTINCT s.CustomerKey) + max(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END)
FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey
WHERE CAST(s.ShipDate AS DATE) IN (DATE '2024-02-16', DATE '2023-02-12') GROUP BY p.Name
