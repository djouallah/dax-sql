SELECT d.Year, r.ProductKey, sum(r.ReturnQty) FROM Returns r JOIN "Date" d ON r.Date = d.Date GROUP BY d.Year, r.ProductKey
