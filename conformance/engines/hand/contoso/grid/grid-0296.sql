SELECT ProductKey, sum(ReturnQty) AS v FROM Returns WHERE ProductKey IS NOT NULL GROUP BY ProductKey
