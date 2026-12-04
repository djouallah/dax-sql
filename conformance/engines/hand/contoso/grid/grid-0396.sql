SELECT d.Month, sum(r.ReturnQty) FROM Returns r LEFT JOIN "Date" d ON r.Date = d.Date WHERE coalesce(d.Year, 0) >= 2024 GROUP BY d.Month
