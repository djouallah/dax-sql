SELECT d.Year, sum(r.ReturnQty) FROM Returns r JOIN "Date" d ON r.Date = d.Date WHERE r.ReturnQty IS NOT NULL GROUP BY d.Year
