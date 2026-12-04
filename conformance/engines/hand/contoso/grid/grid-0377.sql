SELECT d.Month, sum(r.ReturnQty) FROM Returns r LEFT JOIN "Date" d ON r.Date = d.Date GROUP BY d.Month
