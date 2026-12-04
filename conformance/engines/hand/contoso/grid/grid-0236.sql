SELECT Amount, count(*) FROM Sales WHERE ShipDate < DATE '2024-01-03' OR Qty <> 1 GROUP BY Amount
