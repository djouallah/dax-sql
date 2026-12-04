SELECT ProductKey, sum(ReturnQty) AS v FROM Returns GROUP BY ProductKey
