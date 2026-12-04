SELECT ProductKey, ReturnQty, sum(ReturnQty) FROM Returns GROUP BY ProductKey, ReturnQty
