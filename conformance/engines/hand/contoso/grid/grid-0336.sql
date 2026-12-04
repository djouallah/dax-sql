SELECT ProductKey, sum(ReturnQty) FROM Returns WHERE ReturnQty = 1 GROUP BY ProductKey
