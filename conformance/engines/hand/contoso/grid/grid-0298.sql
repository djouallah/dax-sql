SELECT ProductKey, sum(ReturnQty) AS v FROM Returns WHERE coalesce(ProductKey, 0) >= 3 OR coalesce(ReturnQty, 0) <> 2 GROUP BY ProductKey
