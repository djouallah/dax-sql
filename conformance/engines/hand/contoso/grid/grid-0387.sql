SELECT d.Month, sum(r.ReturnQty) FROM Returns r LEFT JOIN "Date" d ON r.Date = d.Date WHERE coalesce(d.Month, 0) >= 11 GROUP BY d.Month
