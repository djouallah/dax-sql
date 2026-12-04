SELECT ReturnQty, sum(ReturnQty) FROM Returns WHERE coalesce(ProductKey, 0) = 4 OR coalesce(ReturnQty, 0) BETWEEN 1 AND 1 GROUP BY ReturnQty
