SELECT ProductKey, sum(ReturnQty) AS v FROM Returns GROUP BY ProductKey ORDER BY v DESC NULLS LAST, ProductKey
