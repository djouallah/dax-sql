SELECT ProductKey, sum(ReturnQty) FROM Returns WHERE coalesce(ProductKey, 0) <> 2 GROUP BY ProductKey
