-- the query column: whether the sale's store is known (its Store row has a name); by it and the
-- order year: lines and sales
SELECT st.Store IS NOT NULL AS known, d.Year, COUNT(*), SUM(x.Quantity * x."Unit Price")
FROM Sales x LEFT JOIN Store st ON st.StoreKey = x.StoreKey
LEFT JOIN "Date" d ON d."Date" = x."Order Date"
GROUP BY ALL
ORDER BY known, d.Year NULLS FIRST
