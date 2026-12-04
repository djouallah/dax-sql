SELECT ProductKey, sum(ReturnQty) FROM Returns WHERE ReturnQty = 2 GROUP BY ProductKey
