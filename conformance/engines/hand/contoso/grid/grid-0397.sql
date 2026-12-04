-- Returned by Date[Month] under Returns[ProductKey] <> 4; returns whose date is not in Date land on the blank month
SELECT d."Month", sum(r.ReturnQty) AS v
FROM Returns r LEFT JOIN "Date" d ON r."Date" = d."Date"
WHERE r.ProductKey <> 4
GROUP BY d."Month"
