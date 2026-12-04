SELECT ProductKey, sum(ReturnQty) FROM Returns WHERE ProductKey >= 3 GROUP BY ProductKey
