SELECT ProductKey, sum(ReturnQty) * 2, sum(ReturnQty) + 1, sum(ReturnQty) FROM Returns GROUP BY ProductKey
