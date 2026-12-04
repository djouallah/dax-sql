SELECT ProductKey, "Date", sum(ReturnQty) FROM Returns GROUP BY ProductKey, "Date"
