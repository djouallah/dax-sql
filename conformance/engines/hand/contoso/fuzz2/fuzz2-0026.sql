-- The smallest quantity twice plus the total quantity.
SELECT min(Qty) * 2 + sum(Qty) FROM Sales
