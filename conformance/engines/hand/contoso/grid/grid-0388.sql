SELECT d.Month, sum(r.ReturnQty) FROM Returns r LEFT JOIN "Date" d ON r.Date = d.Date WHERE coalesce(r.ProductKey, 0) < 3 GROUP BY d.Month
