SELECT d.Year, sum(r.ReturnQty) FROM Returns r JOIN "Date" d ON r.Date = d.Date WHERE d.Date = DATE '2023-03-22' GROUP BY d.Year
