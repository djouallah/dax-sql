SELECT ProductKey, sum(ReturnQty) FROM Returns WHERE ReturnQty IS NOT NULL GROUP BY ProductKey
