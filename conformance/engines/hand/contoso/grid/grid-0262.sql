SELECT ProductKey, sum(ReturnQty) FROM Returns GROUP BY ProductKey ORDER BY ProductKey
